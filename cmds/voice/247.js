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

// ==== Opus silence stream (infinite, 20ms) ====
function makeOpusSilenceStream() {
  const frame = Buffer.from([0xF8, 0xFF, 0xFE]); // opus silence
  let timer = null;

  const stream = new Readable({
    read() { /* push handled by timer */ },
  });

  timer = setInterval(() => {
    // push 1 opus packet كل 20ms
    if (!stream.destroyed) stream.push(frame);
  }, 20);

  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
    try { stream.push(null); } catch {}
  };

  stream.on('close', stop);
  stream.on('end', stop);
  stream.stop = stop;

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

// نخزّنو وضعية كل Guild
if (!global.__stayvc) global.__stayvc = new Map();

module.exports = {
  name: '247',
  aliases: ['stay', '24/7'],
  description: 'Keep the bot connected 24/7 in a voice channel (type again with "off" to leave).',
  /**
   * +247             -> يدخل لروم ديالك ويشد 24/7
   * +247 #channel    -> يدخل للروم المحدد
   * +247 off         -> يخرج ويطفّي 24/7
   */
  async execute(message, args, client) {
    if (!message.guild) return;

    // OFF
    if (args[0]?.toLowerCase() === 'off') {
      const current = global.__stayvc.get(message.guild.id);
      try {
        if (current?.silence) current.silence.stop();
        if (current?.player) current.player.stop(true);
        if (current?.connection && current.connection.state.status !== 'destroyed') {
          current.connection.destroy();
        }
      } catch (_) {}
      global.__stayvc.delete(message.guild.id);
      return void message.channel.send(ok('Left voice channel and disabled 24/7.'));
    }

    // Permissions
    const me = message.guild.members.me;
    if (
      !me?.permissions.has(PermissionsBitField.Flags.Connect) ||
      !me?.permissions.has(PermissionsBitField.Flags.Speak)
    ) {
      return void message.channel.send(
        err('I need **Connect** and **Speak** permissions in that voice channel.')
      );
    }

    // Resolve voice channel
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
      return void message.channel.send(
        err('Join a voice channel first, or specify one: `+247 #voice`')
      );
    }

    // if already staying, move if different
    const existing = global.__stayvc.get(message.guild.id);
    if (existing?.connection) {
      try {
        if (existing.connection.joinConfig.channelId === targetChannel.id) {
          return void message.channel.send(ok(`Already staying 24/7 in <#${targetChannel.id}>.`));
        }
        if (existing?.silence) existing.silence.stop();
        existing.connection.destroy();
      } catch (_) {}
    }

    // Create connection
    const connection = joinVoiceChannel({
      channelId: targetChannel.id,
      guildId: message.guild.id,
      adapterCreator: message.guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: false,
    });

    // Create player
    const player = createAudioPlayer({
      behaviors: { noSubscriber: NoSubscriberBehavior.Play },
    });

    // function to (re)start silence
    const startSilence = () => {
      const silence = makeOpusSilenceStream();
      const resource = createAudioResource(silence, { inputType: StreamType.Opus });
      player.play(resource);
      return silence;
    };

    let silence = startSilence();

    // on idle (شي حاجة قطعات الستريم) نعاودو نطلعو سايلنس جديد
    player.on('idle', () => {
      try { if (silence) silence.stop(); } catch {}
      silence = startSilence();
    });

    // Sub
    try {
      connection.subscribe(player);
    } catch (e) {
      try { connection.destroy(); } catch {}
      return void message.channel.send(err('Failed to subscribe to audio. I may lack permissions.'));
    }

    // Reconnect logic
    const tryRecover = async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
        // OK
      } catch {
        try { connection.destroy(); } catch {}
        global.__stayvc.delete(message.guild.id);
      }
    };

    connection.on(VoiceConnectionStatus.Disconnected, tryRecover);

    connection.on(VoiceConnectionStatus.Destroyed, () => {
      try { player.stop(true); } catch {}
      try { if (silence) silence.stop(); } catch {}
    });

    // Edge: لو بقى عالق فـ Connecting/Signalling بزاف، نززّو حتى يكون Ready
    connection.on('stateChange', async (_o, n) => {
      if (n.status === VoiceConnectionStatus.Connecting || n.status === VoiceConnectionStatus.Signalling) {
        try {
          await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
        } catch {
          // لو ما قدرش يوصل Ready نطيّحو باش مايبقاش عالق
          try { connection.destroy(); } catch {}
          global.__stayvc.delete(message.guild.id);
        }
      }
    });

    // Save refs
    global.__stayvc.set(message.guild.id, { connection, player, channelId: targetChannel.id, silence });

    // Notify
    return void message.channel.send(
      new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `🔊 **24/7 Enabled**\n` +
          `• Channel: <#${targetChannel.id}>\n` +
          `• Keepalive: **Opus silence 20ms**\n` +
          `• Reconnect: **ON** (auto)\n\n` +
          `Use \`+247 off\` to stop.`
        )
      ).toJSON
        ? {
            flags: MessageFlags.IsComponentsV2,
            components: [
              new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `🔊 **24/7 Enabled**\n• Channel: <#${targetChannel.id}>\n• Keepalive: **Opus silence 20ms**\n• Reconnect: **ON** (auto)\n\nUse \`+247 off\` to stop.`
                )
              ),
            ],
          }
        : ok(`24/7 enabled in <#${targetChannel.id}>.`)
    );
  },
};
