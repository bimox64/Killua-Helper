// noprefix/7el.js
const { PermissionsBitField, EmbedBuilder } = require("discord.js");

module.exports = {
  name: "7el",
  aliases: ["open"],
  async execute(message, args, client, db) {
    // Check user permissions
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      const reply = await message.reply("🚫 You don't have permission to unlock the chat.");
      setTimeout(() => reply.delete().catch(() => {}), 5000);
      return;
    }

    // Check bot permissions
    if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      const reply = await message.reply("⚠️ I need **Manage Channels** permission to unlock this channel.");
      setTimeout(() => reply.delete().catch(() => {}), 5000);
      return;
    }

    const channel = message.channel;

    try {
      // Unlock the channel for everyone
      await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
        SendMessages: true,
      });

      // Create elegant embed
      const embed = new EmbedBuilder()
        .setColor(0x43b581)
        .setTitle("<:unlock:1435739524549574697> Chat Unlocked")
        .setDescription(`The channel ${channel} has been unlocked successfully.`)
        .addFields(
          { name: "Moderator", value: `${message.author}`, inline: true },
          { name: "Status", value: "Unlocked <:unlock:1435739524549574697>", inline: true }
        )
        .setFooter({ text: "This message will auto-delete after 8 seconds." })
        .setTimestamp();

      // Send message and auto-delete after 8 seconds
      const msg = await message.channel.send({ embeds: [embed] });
      setTimeout(() => msg.delete().catch(() => {}), 8000);

    } catch (err) {
      console.error("Error unlocking channel:", err);
      const reply = await message.reply("<:Wrong:1435712738687979530> I couldn't unlock the channel. Check my permissions.");
      setTimeout(() => reply.delete().catch(() => {}), 5000);
    }
  },
};
