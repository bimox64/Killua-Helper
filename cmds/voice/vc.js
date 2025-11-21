const { 
  ContainerBuilder, 
  TextDisplayBuilder, 
  MessageFlags, 
  PermissionsBitField, 
  ChannelType 
} = require('discord.js');
const { e } = require('../../utils/emoji');

module.exports = {
  name: 'vc',
  aliases: ['voicestats', 'voicestat', 'vstats'],
  description: 'Show voice and server statistics. Requires View Channels permission.',
  async execute(message, args, client, db) {
    const sendReply = (desc, isError = false) => {
      const prefix = isError ? '❌' : '✅';
      const text = new TextDisplayBuilder().setContent(`${prefix} ${desc}`);
      const container = new ContainerBuilder().addTextDisplayComponents(text);
      return message.reply({ flags: MessageFlags.IsComponentsV2, components: [container] });
    };

    if (!message.guild) {
      return sendReply('This command can only be used in a server.', true);
    }

    if (
      !message.member.permissions.has(PermissionsBitField.Flags.ViewChannel) &&
      !message.member.permissions.has(PermissionsBitField.Flags.Administrator)
    ) {
      return sendReply('You need **View Channels** permission to use this command.', true);
    }

    try {
      const guild = message.guild;

      // 🔄 نحدّث معلومات السيرفر و الميمبرز باش الإحصائيات تكون LIVE
      await guild.fetch().catch(() => null);
      await guild.members.fetch().catch(() => null);

      // 👂 الناس لي فالغرف الصوتية (بوتات + ناس)
      const membersInVoice = guild.members.cache.filter(m => m.voice.channel);
      const totalMembersInVoice = membersInVoice.size;

      // 🟢 الأعضاء الأونلاين (بلا بوتات) مع تحقق حقيقي من presence
      const onlineMembers = guild.members.cache.filter(
        m =>
          !m.user.bot &&
          m.presence &&                      // خاص presence تكون موجودة
          m.presence.status !== 'offline'    // ومشي offline
      );
      const totalOnlineMembers = onlineMembers.size;

      // 👥 الميمبرز كاملين فالسيرفر (مع البوتات)
      const totalMembers = guild.memberCount;

      // 💎 عدد البوستات (boosts)
      const boostCount = guild.premiumSubscriptionCount || 0;

      const serverName = guild.name;

      // 🧾 النص القديم + UI ديال الكاردات فالسفل
      const cardsBlock =
        '```ini\n' +
       `[ <:member:1441220597005942945> Members : ${totalMembers.toLocaleString()} ]\n` +   
       `[ <:colorized_voice_locked:1441221021029109912> In Voice : ${totalMembersInVoice.toLocaleString()} ]\n` +
       `[ <a:boost:1441219900663140476> Boosts  : ${boostCount.toLocaleString()} ]\n` +
        '```';

      const statsText = 
        `## ${serverName} stats\n` +
        `All members : ${totalMembers.toLocaleString()}\n` +
        `Online members : ${totalOnlineMembers.toLocaleString()}\n` +
        `In voice : ${totalMembersInVoice.toLocaleString()}\n\n` +
        cardsBlock;

      const statsDisplay = new TextDisplayBuilder().setContent(statsText);
      const container = new ContainerBuilder().addTextDisplayComponents(statsDisplay);

      return message.reply({ 
        flags: MessageFlags.IsComponentsV2, 
        components: [container] 
      });

    } catch (error) {
      console.error('Error getting voice stats:', error);
      return sendReply('Failed to get voice statistics. Please try again.', true);
    }
  },
};
