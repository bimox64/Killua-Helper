// cmds/voice/247.js
const {
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  PermissionsBitField,
} = require('discord.js');

const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  NoSubscriberBehavior,
  StreamType,
  VoiceConnectionStatus,
  entersState,
} = require('@discordjs/voice');

const { Readable } = require('node:stream');

// Simple 20ms opus silent frame
class Silence extends Readable {
  _read() {
    // Opus silence frame
    this.push(Buffer.from([0xF8, 0xFF, 0xFE]));
  }
}

function ok(desc) {
  const c = new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`✅ ${desc}`)
  );
  return { flags: MessageFlags.IsComponentsV2, components: [c] };
}

function err(desc) {
  const c = new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`❌ ${desc}`)
  );
  return { flags: MessageFlags.IsComponentsV2, components: [c] };
}

// keep a per-guild reference so connection/player ما يتضربوش بـ GC
if (!global.__stayvc) global.__stayvc = new Map();

module.exports = {
  name: '247',
  aliases: ['stay', '24/7'],
  description: 'Keep the bot connected 24/7 in a voice channel (type again with "off" to leave).',
  /**
   * Usage:
   *  +247             -> joins the caller’s current voice channel and stays 24/7
   *  +247 #channel    -> joins the mentioned voice channel
   *  +247 off         -> leaves and stops 24/7
   */
  async execute(message, args, client /*, db */) {
    if (!message.guild) return;

    // Turn off / leave
    if (args[0] && args[0].toLowerCase() === 'off') {
      const current = global.__stayvc.get(message.guild.id);
      try {
        if (current?.player) current.player.stop(true);
        if (current?.connection?.state?.status !== 'destroyed') current?.connection?.destroy();
      } catch (_) {}
      global.__stayvc.delete(message.guild.id);
      return void message.channel.send(ok('Left voice channel and disabled 24/7.'));
    }

    // Permissions checks
    const me = message.guild.members.me;
    if (!me?.permissions.has(PermissionsBitField.Flags.Connect) ||
        !me?.permissions.has(PermissionsBitField.Flags.Speak)) {
      return void message.channel.send(err('I need **Connect** and **Speak** permissions in that voice channel.'));
    }

    // Resolve target voice channel:
    // 1) mention or ID in args, else 2) author’s current voice channel
    let targetChannel = null;

    // from mentions
    const chMention = message.mentions.channels.first();
    if (chMention && chMention.isVoiceBased()) targetChannel = chMention;

    // from raw id
    if (!targetChannel && args[0] && /^\d{17,19}$/.test(args[0])) {
      try {
        const byId = await message.guild.channels.fetch(args[0]);
        if (byId?.isVoiceBased()) targetChannel = byId;
      } catch (_) {}
    }

    // from member voice
    if (!targetChannel) {
      const userVC = message.member?.voice?.channel;
      if (userVC?.isVoiceBased()) targetChannel = userVC;
    }

    if (!targetChannel) {
      return void message.channel.send(err('Join a voice channel first, or specify one: `+247 #voice`'));
    }

    // If already active in the same guild, just move if different channel
    const existing = global.__stayvc.get(message.guild.id);
    if (existing?.connection) {
      try {
        if (existing.connection.joinConfig.channelId === targetChannel.id) {
          return void message.channel.send(ok(`Already staying 24/7 in <#${targetChannel.id}>.`));
        }
        // move to another channel
        existing.connection.destroy();
      } catch (_) {}
    }

    // Create connection
    const connection = joinVoiceChannel({
      channelId: targetChannel.id,
      guildId: message.guild.id,
      adapterCreator: message.guild.voiceAdapterCreator,
      selfDeaf: false, // keep ears open if you want to expand features
      selfMute: false,
    });

    // Create player with silence loop
    const player = createAudioPlayer({
      behaviors: { noSubscriber: NoSubscriberBehavior.Play },
    });

    const playSilence = () => {
      const resource = createAudioResource(new Silence(), {
        inputType: StreamType.Opus,
      });
      player.play(resource);
    };

    playSilence();

    // auto-loop silence when idle
    player.on('idle', () => {
      playSilence();
    });

    // Subscribe connection to player
    try {
      connection.subscribe(player);
    } catch (e) {
      connection.destroy();
      return void message.channel.send(err('Failed to subscribe to audio. I may lack permissions.'));
    }

    // Robust reconnect handling
    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
        // recovered
      } catch {
        try { connection.destroy(); } catch {}
        global.__stayvc.delete(message.guild.id);
      }
    });

    connection.on(VoiceConnectionStatus.Destroyed, () => {
      try { player.stop(true); } catch {}
    });

    // Save refs
    global.__stayvc.set(message.guild.id, { connection, player, channelId: targetChannel.id });

    // Notify
    return void message.channel.send(
      new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `🔊 **24/7 Enabled**\n` +
            `• Channel: <#${targetChannel.id}>\n` +
            `• Reconnect: **ON** (auto)\n\n` +
            `Use \`+247 off\` to stop.`
          )
        )
        .toJSON
        ? { flags: MessageFlags.IsComponentsV2, components: [new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `🔊 **24/7 Enabled**\n• Channel: <#${targetChannel.id}>\n• Reconnect: **ON** (auto)\n\nUse \`+247 off\` to stop.`
              )
            )] }
        : {
            flags: MessageFlags.IsComponentsV2,
            components: [
              new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `🔊 **24/7 Enabled**\n• Channel: <#${targetChannel.id}>\n• Reconnect: **ON** (auto)\n\nUse \`+247 off\` to stop.`
                )
              ),
            ],
          }
    );
  },
};
