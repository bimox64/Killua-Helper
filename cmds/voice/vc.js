const { 
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  PermissionsBitField,
  ChannelType
} = require('discord.js');

module.exports = {
  name: 'vc',
  aliases: ['voicestats', 'voicestat', 'vstats'],
  description: 'Show voice and server statistics. Requires View Channels permission.',
  async execute(message, args, client, db) {

    const sendError = (desc) => {
      const text = new TextDisplayBuilder().setContent(`❌ ${desc}`);
      const c = new ContainerBuilder().addTextDisplayComponents(text);
      return message.reply({ flags: MessageFlags.IsComponentsV2, components: [c] });
    };

    if (!message.guild) {
      return sendError('This command can only be used in a server.');
    }

    if (
      !message.member.permissions.has(PermissionsBitField.Flags.ViewChannel) &&
      !message.member.permissions.has(PermissionsBitField.Flags.Administrator)
    ) {
      return sendError('You need **View Channels** permission to use this command.');
    }

    try {
      const guild = message.guild;

      // نتأكد عندنا داتا طازة
      await guild.fetch();

      // الناس اللي فالصوت
      const membersInVoice = guild.members.cache.filter(m => m.voice?.channel);
      const totalMembersInVoice = membersInVoice.size;

      // الناس online (ماشي بوتات)
      const onlineMembers = guild.members.cache.filter(
        m => !m.user.bot && m.presence?.status && m.presence.status !== 'offline'
      );
      const totalOnline = onlineMembers.size;

      // جميع الأعضاء (بدون بوتات)
      const totalMembers =
        guild.memberCount - guild.members.cache.filter(m => m.user.bot).size;

      // عدد البوسترز
      const boostersCount = guild.members.cache.filter(m => m.premiumSince).size;

      // نص جميل فالامبد بحال الكرويات اللي فالصورة
      const statsText =
        `## ${guild.name} statistics\n` +
        `\n` +
        `🧑‍🤝‍🧑 **Members:** \`${totalMembers.toLocaleString()}\`\n` +
        `🟢 **Online:** \`${totalOnline.toLocaleString()}\`\n` +
        `🔊 **In Voice:** \`${totalMembersInVoice.toLocaleString()}\`\n` +
        `💎 **Boosters:** \`${boostersCount.toLocaleString()}\``;

      const statsDisplay = new TextDisplayBuilder().setContent(statsText);
      const container = new ContainerBuilder().addTextDisplayComponents(statsDisplay);

      return message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [container],
      });

    } catch (error) {
      console.error('Error getting voice stats:', error);
      return sendError('Failed to get voice statistics. Please try again.');
    }
  },
};
