const Command = require('../../structures/Command');
const { success, info, error } = require('../../utils/embeds');
const { setGuild } = require('../../utils/store');
const { joinVoiceChannel, entersState, VoiceConnectionStatus } = require('@discordjs/voice');

module.exports = new Command({
  name: '247',
  label: 'Voice',
  description: 'Make the bot join a voice channel 24/7.',
  usage: '+setvc <voiceChannelId>',
  permissions: ['Administrator'],
  async execute(client, message, args) {
    if (!message.member.permissions.has('Administrator')) return message.reply('Administrator only.');
    const channelId = args[0];
    const vc = message.guild.channels.cache.get(channelId);
    if (!vc || vc.type !== 2)
      return message.reply({ embeds: [info('Usage', '`+setvc <voiceChannelId>` (must be a voice channel id)')] });

    try {
      const conn = joinVoiceChannel({
        channelId: vc.id,
        guildId: vc.guild.id,
        adapterCreator: vc.guild.voiceAdapterCreator,
        selfDeaf: false,
      });
      await entersState(conn, VoiceConnectionStatus.Ready, 15000);
      setGuild(message.guild.id, { vc: vc.id });
      return message.reply({ embeds: [success('Connected', `Now staying 24/7 in **${vc.name}**.`)] });
    } catch (e) {
      console.error(e);
      return message.reply({ embeds: [error('Join failed', 'I could not join that voice channel.')] });
    }
  }
});
