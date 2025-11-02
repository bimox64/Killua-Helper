const {
  ContainerBuilder,
  TextDisplayBuilder,
  MediaGalleryBuilder,
  MessageFlags
} = require('discord.js');

module.exports = {
  name: 'banner',
  aliases: ['b'],
  description: 'Displays a user\'s banner in V2 container format.',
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

    // Fetch user to get banner (user object from cache may not have banner info)
    try {
      user = await client.users.fetch(user.id, { force: true });
    } catch (error) {
      console.error("Failed to fetch full user info:", error);
      // fallback to previous user if error
    }

    // User (global) banner
    const userBannerUrl = user.banner
      ? user.bannerURL({ dynamic: true, size: 4096 })
      : null;

    // NEW: Server (guild) banner
    let guildBannerUrl = null;
    if (message.guild && typeof message.guild.bannerURL === 'function') {
      try {
        guildBannerUrl = message.guild.bannerURL({ size: 4096, dynamic: true }) || null;
      } catch (_) {
        guildBannerUrl = null;
      }
    }

    // If neither exists, keep same behavior (simple text)
    if (!userBannerUrl && !guildBannerUrl) {
      return message.channel.send(`${user.tag} does not have a banner set.${message.guild ? ' (Server has no banner too)' : ''}`);
    }

    // Title / Description text
    const lines = [];
    lines.push(`Banner of <@${user.id}>`);
    if (message.guild) {
      lines.push(`• Server Banner: ${guildBannerUrl ? 'available ✅' : 'not set ❌'}`);
    }
    lines.push(`• User Banner: ${userBannerUrl ? 'available ✅' : 'not set ❌'}`);
    lines.push('');
    if (guildBannerUrl) lines.push(`> Download (Server): [PNG](${guildBannerUrl})`);
    if (userBannerUrl) lines.push(`> Download (User): [PNG](${userBannerUrl})`);

    const titleText = new TextDisplayBuilder().setContent(lines.join('\n'));

    // Media gallery: show server then user
    const mediaGallery = new MediaGalleryBuilder();
    if (guildBannerUrl) mediaGallery.addItems(media => media.setURL(guildBannerUrl));
    if (userBannerUrl)  mediaGallery.addItems(media => media.setURL(userBannerUrl));

    const container = new ContainerBuilder()
      .addTextDisplayComponents(titleText)
      .addMediaGalleryComponents(mediaGallery);

    await message.channel.send({
      flags: MessageFlags.IsComponentsV2,
      components: [container]
    });
  }
};
