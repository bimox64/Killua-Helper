const {
  ContainerBuilder,
  TextDisplayBuilder,
  MediaGalleryBuilder,
  MessageFlags
} = require('discord.js');

module.exports = {
  name: 'banner',
  aliases: ['b'],
  description: 'Displays the user’s global banner and server banner (each in a separate message).',
  async execute(message, args, client) {
    let user;

    // Try to fetch user by mention or ID in message content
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

    // Ensure we have full user (banner may not be in cache)
    try {
      user = await client.users.fetch(user.id, { force: true });
    } catch (error) {
      console.error("Failed to fetch full user info:", error);
    }

    // --- Global (user) banner
    const globalBannerUrl = user.banner
      ? user.bannerURL({ dynamic: true, size: 4096 })
      : null;

    // --- Server (member) banner
    let serverBannerUrl = null;
    if (message.guild) {
      try {
        const member = await message.guild.members.fetch(user.id);
        if (member && member.banner) {
          serverBannerUrl = member.bannerURL({ dynamic: true, size: 4096 });
        }
      } catch (_) {
        // ignore if member not found or no permissions
      }
    }

    // If nothing exists, send a single notice
    if (!globalBannerUrl && !serverBannerUrl) {
      return message.channel.send(`❌ <@${user.id}> has no **global** or **server** banner.`);
    }

    // --- Send GLOBAL banner (own message)
    if (globalBannerUrl) {
      const globalTitle = new TextDisplayBuilder().setContent(
        `## 🌐 Global Banner\nUser: <@${user.id}>\n\n> **Download:** [PNG](${globalBannerUrl})`
      );
      const globalGallery = new MediaGalleryBuilder().addItems(media => media.setURL(globalBannerUrl));
      const globalContainer = new ContainerBuilder()
        .addTextDisplayComponents(globalTitle)
        .addMediaGalleryComponents(globalGallery);

      await message.channel.send({
        flags: MessageFlags.IsComponentsV2,
        components: [globalContainer]
      });
    }

    // --- Send SERVER banner (own message)
    if (serverBannerUrl) {
      const serverTitle = new TextDisplayBuilder().setContent(
        `## 🏠 Server Banner\nUser: <@${user.id}>\nServer: **${message.guild?.name || 'N/A'}**\n\n> **Download:** [PNG](${serverBannerUrl})`
      );
      const serverGallery = new MediaGalleryBuilder().addItems(media => media.setURL(serverBannerUrl));
      const serverContainer = new ContainerBuilder()
        .addTextDisplayComponents(serverTitle)
        .addMediaGalleryComponents(serverGallery);

      await message.channel.send({
        flags: MessageFlags.IsComponentsV2,
        components: [serverContainer]
      });
    }
  }
};
