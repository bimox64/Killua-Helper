// noprefix/aji.js
const { EmbedBuilder, PermissionsBitField } = require("discord.js");

function sendTemp(message, desc, color = 0x2b2d31) {
  const embed = new EmbedBuilder()
    .setDescription(desc)
    .setColor(color)
    .setFooter({ text: "⏳ This message will auto-delete in 8s" })
    .setTimestamp();

  return message.channel
    .send({ embeds: [embed] })
    .then((msg) => setTimeout(() => msg.delete().catch(() => {}), 8000))
    .catch(() => {});
}

module.exports = {
  name: "aji",
  aliases: [],
  description: "Move a user to your current voice channel. Usage: aji <@user|userId>",
  async execute(message, args, client) {
    if (!message.guild) return;

    const dest = message.member?.voice?.channel;
    if (!dest) return sendTemp(message, "❌ **Join a voice channel first.**", 0xff4444);

    const me = message.guild.members.me;
    if (
      !me?.permissions?.has(PermissionsBitField.Flags.MoveMembers) ||
      !me?.permissions?.has(PermissionsBitField.Flags.Connect) ||
      !me?.permissions?.has(PermissionsBitField.Flags.Speak)
    ) {
      return sendTemp(
        message,
        "❌ **I need `Move Members`, `Connect`, and `Speak` permissions.**",
        0xff4444
      );
    }

    if (!message.member.permissions.has(PermissionsBitField.Flags.MoveMembers))
      return sendTemp(message, "⚠️ **You need the `Move Members` permission.**", 0xffcc00);

    const targetId =
      message.mentions.members.first()?.id ||
      (args[0] && args[0].match(/^\d{17,19}$/) ? args[0] : null);

    if (!targetId)
      return sendTemp(message, "❌ **Provide a user mention or ID.** Example: `aji @User`", 0xff4444);

    const target = await message.guild.members.fetch(targetId).catch(() => null);
    if (!target) return sendTemp(message, "❌ **I couldn’t find that user.**", 0xff4444);

    const src = target.voice?.channel;
    if (!src) return sendTemp(message, "❌ **That user is not connected to any voice channel.**", 0xff4444);

    try {
      await target.voice.setChannel(dest, `aji by ${message.author.tag}`);
      return sendTemp(
        message,
        `✅ **Moved** <@${target.id}> **to** <#${dest.id}>`,
        0x57f287
      );
    } catch (e) {
      return sendTemp(
        message,
        "❌ **Failed to move the user. Check my role position or permissions.**",
        0xff4444
      );
    }
  },
};
