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
  AudioPlayerStatus,
} = require('@discordjs/voice');

const { PassThrough } = require('node:stream');

/** Continuous opus silence (F8 FF FE) every 20ms */
function createSilenceStream() {
  const stream = new PassThrough();
  const frame = Buffer.from([0xF8, 0xFF, 0xFE]); // opus silence frame
  const interval = setInterval(() => stream.write(frame), 20);
  stream.once('close', () => clearInterval(interval));
  stream.once('end', () => clearInterval(interval));
  return stream;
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

// مرجع لكل سيرفر باش ما يتغاربيج GC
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
        current?.player?.stop(true);
        if (current?.connection?.state?.status !== 'destroyed') current?.connection?.destroy();
      } catch (_) {}
      global.__stayvc.delete(message.guild.id);
      return void message.channel.send(ok('Left voice channel and disabled 24/7.'));
    }

    // Permissions (guild-level)
    const me = message.guild.members.me;
    if (!me) return;
    if (!me.permissions.has(PermissionsBitField.Flags.Connect) ||
        !me.permissions.has(PermissionsBitField.Flags.Speak)) {
      return void message.channel.send(err('I need **Connect** and **Speak** permissions.'));
    }

    // Resolve target voice channel
    let targetChannel = null;

    const chMention = message.mentions.channels.first();
    if (chMention?.isVoiceBased()) targetChannel = chMention;

    if (!targetChannel && args[0] && /^\d{17,19}$/.test(args[0])) {
      try {
        const byId = await message.guild.channels.fetch(args[0]);
        if (byId?.isVoiceBased()) targetChannel = byId;
      } catch (_) {}
    }

    if (!targetChannel) {
      const userVC = message.member?.voice?.channel;
      if (userVC?.isVoiceBased()) targetChannel = userVC;
    }

    if (!targetChannel) {
      return void message.channel.send(err('Join a voice channel first, or specify one: `+247 #voice`'));
    }

    // Channel-specific permissions
    const permsInChannel = targetChannel.permissionsFor(me);
    if (!permsInChannel?.has(PermissionsBitField.Flags.Connect) ||
        !permsInChannel?.has(PermissionsBitField.Flags.Speak)) {
      return void message.channel.send(err(`I need **Connect** and **Speak** in <#${targetChannel.id}>.`));
    }

    // If already active, move if different
    const existing = global.__stayvc.get(message.guild.id);
    if (existing?.connection) {
      try {
        if (existing.connection.joinConfig.channelId === targetChannel.id) {
          return void message.channel.send(ok(`Already staying 24/7 in <#${targetChannel.id}>.`));
        }
        existing.connection.destroy();
      } catch (_) {}
    }

    // Join connection
    const connection = joinVoiceChannel({
      channelId: targetChannel.id,
      guildId: message.guild.id,
      adapterCreator: message.guild.voiceAdapterCreator,
      selfDeaf: true,   // الأفضل يبقى متصمّت
      selfMute: false,
    });

    // Player + continuous silence
    const player = createAudioPlayer({
      behaviors: { noSubscriber: NoSubscriberBehavior.Play },
    });

    const startSilence = () => {
      const silenceStream = createSilenceStream();
      const resource = createAudioResource(silenceStream, {
        inputType: StreamType.Opus,
      });
      player.play(resource);
    };

    startSilence();

    // لو وقع idle لأي سبب، رجّع الصمت فوراً
    player.on(AudioPlayerStatus.Idle, startSilence);
    player.on('error', (e) => console.error('[247] player error:', e));

    try {
      connection.subscribe(player);
    } catch (e) {
      connection.destroy();
      return void message.channel.send(err('Failed to subscribe to audio. I may lack permissions.'));
    }

    // Reconnect handling
    connection.on(VoiceConnectionStatus.Disconnected, async (oldState, newState) => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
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
    const c = new ContainerBuilder().addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `🔊 **24/7 Enabled**\n` +
        `• Channel: <#${targetChannel.id}>\n` +
        `• Reconnect: **ON** (auto)\n\n` +
        `Use \`+247 off\` to stop.`
      )
    );

    return void message.channel.send({
      flags: MessageFlags.IsComponentsV2,
      components: [c],
    });
  },
};
