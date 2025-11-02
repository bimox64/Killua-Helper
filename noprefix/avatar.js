const {
  ContainerBuilder,
  TextDisplayBuilder,
  MediaGalleryBuilder,
  MessageFlags
} = require('discord.js');

module.exports = {
  name: 'avatar',
  aliases: ['a'],
  description: 'Displays a user\'s avatar in V2 container format.',
  async execute(message, args, client) {
    let user;

    const userId = message.content.match(/\d{17,19}/);
    if (userId) {
      try {
        user = await client.users.fetch(userId[0]);
      } catch (error) {
        console.error("Failed to fetch user by ID:", error);
        user = message.author;
      }
    } else {
      user = message.author;
    }

    // Global avatar (ديال الحساب العام)
    const avatarUrl = user.displayAvatarURL({ dynamic: true, size: 4096 });

    // Server avatar (ديال السيرفر) إذا كان معيّن
    let serverAvatarUrl = null;
    if (message.guild) {
      try {
        const member = await message.guild.members.fetch(user.id);
        if (member && member.avatar) {
          serverAvatarUrl = member.avatarURL({ dynamic: true, size: 4096 });
        }
      } catch (e) {
        // ما ندير والو إذا ما لقيناهش
      }
    }

    const titleLines = [];
    titleLines.push(`Avatar of <@${user.id}>`);
    if (serverAvatarUrl) {
      titleLines.push(`• Server Avatar: available ✅`);
    } else {
      titleLines.push(`• Server Avatar: not set ❌`);
    }
    titleLines.push(`• Global Avatar: available ✅`);

    const titleText = new TextDisplayBuilder().setContent(titleLines.join('\n'));

    // نحطّو الصّور فـ MediaGallery: الأول Server (إلا كان)، من بعد Global
    const mediaGallery = new MediaGalleryBuilder();
    if (serverAvatarUrl) {
      mediaGallery.addItems(media => media.setURL(serverAvatarUrl));
    }
    mediaGallery.addItems(media => media.setURL(avatarUrl));

    const container = new ContainerBuilder()
      .addTextDisplayComponents(titleText)
      .addMediaGalleryComponents(mediaGallery);

    await message.channel.send({
      flags: MessageFlags.IsComponentsV2,
      components: [container]
    });
  }
};
