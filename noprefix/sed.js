// noprefix/sed.js
const { PermissionsBitField, EmbedBuilder } = require("discord.js");

module.exports = {
  name: "sed",
  aliases: ["close"],
  async execute(message, args, client, db) {
    // Check user permissions
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      const reply = await message.reply("🚫 You don't have permission to lock the chat.");
      setTimeout(() => reply.delete().catch(() => {}), 5000);
      return;
    }

    // Check bot permissions
    if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      const reply = await message.reply("⚠️ I need **Manage Channels** permission to lock this channel.");
      setTimeout(() => reply.delete().catch(() => {}), 5000);
      return;
    }

    const channel = message.channel;

    try {
      // Lock the channel for everyone
      await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
        SendMessages: false,
      });

      // Create elegant embed
      const embed = new EmbedBuilder()
        .setColor(0xff4444)
        .setTitle("<:locked:1435739418446004265> Chat Locked")
        .setDescription(`The channel ${channel} has been locked successfully.`)
        .addFields(
          { name: "Moderator", value: `${message.author}`, inline: true },
          { name: "Status", value: "Locked <:locked:1435739418446004265>", inline: true }
        )
        .setFooter({ text: "This message will auto-delete after 8 seconds." })
        .setTimestamp();

      // Send message and auto-delete after 8 seconds
      const msg = await message.channel.send({ embeds: [embed] });
      setTimeout(() => msg.delete().catch(() => {}), 8000);

    } catch (err) {
      console.error("Error locking channel:", err);
      const reply = await message.reply("<:Wrong:1435712738687979530> I couldn't lock the channel. Check my permissions.");
      setTimeout(() => reply.delete().catch(() => {}), 5000);
    }
  },
};
