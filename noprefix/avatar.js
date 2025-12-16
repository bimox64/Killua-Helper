const {
  ContainerBuilder,
  TextDisplayBuilder,
  MediaGalleryBuilder,
  MessageFlags
} = require('discord.js');

module.exports = {
  name: 'avatar',
  aliases: ['av'],
  description: 'Displays a user\'s global and server avatar (if available) in V2 container format.',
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

    const globalAvatar = user.displayAvatarURL({ dynamic: true, size: 4096 });
    let serverAvatar = null;

    // Try to fetch server avatar if in a guild
    if (message.guild) {
      try {
        const member = await message.guild.members.fetch(user.id);
        if (member && member.avatar) {
          serverAvatar = member.displayAvatarURL({ dynamic: true, size: 4096 });
        }
      } catch (err) {
        console.error("Failed to fetch server avatar:", err);
      }
    }

    // If has server avatar, send it separately
    if (serverAvatar) {
      const serverTitle = new TextDisplayBuilder()
        .setContent(`Server Avatar of <@${user.id}>`);

      const serverMedia = new MediaGalleryBuilder().addItems(media =>
        media.setURL(serverAvatar)
      );

      const serverContainer = new ContainerBuilder()
        .addTextDisplayComponents(serverTitle)
        .addMediaGalleryComponents(serverMedia);

      await message.channel.send({
        flags: MessageFlags.IsComponentsV2,
        components: [serverContainer]
      });
    }

    // Always send global avatar
    const globalTitle = new TextDisplayBuilder()
      .setContent(`Global Avatar of <@${user.id}>`);

    const globalMedia = new MediaGalleryBuilder().addItems(media =>
      media.setURL(globalAvatar)
    );

    const globalContainer = new ContainerBuilder()
      .addTextDisplayComponents(globalTitle)
      .addMediaGalleryComponents(globalMedia);

    await message.channel.send({
      flags: MessageFlags.IsComponentsV2,
      components: [globalContainer]
    });
  }
};
