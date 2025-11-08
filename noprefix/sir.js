// noprefix/sir.js
const { EmbedBuilder, PermissionsBitField, ChannelType } = require("discord.js");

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

function getFirstId(text) {
  const m = text?.match(/\d{17,19}/);
  return m ? m[0] : null;
}

async function resolveMember(message, arg) {
  // mention first
  const mUser = message.mentions.users.first();
  if (mUser) {
    try { return await message.guild.members.fetch(mUser.id); } catch { /* ignore */ }
  }
  // raw id
  const id = getFirstId(arg);
  if (id) {
    try { return await message.guild.members.fetch(id); } catch { /* ignore */ }
  }
  return null;
}

async function resolveVoiceChannel(message, arg) {
  // mention first
  const mChannel = message.mentions.channels.first();
  if (mChannel && mChannel.type === ChannelType.GuildVoice) return mChannel;

  // raw id
  const id = getFirstId(arg);
  if (id) {
    try {
      const ch = await message.guild.channels.fetch(id);
      if (ch?.type === ChannelType.GuildVoice) return ch;
    } catch { /* ignore */ }
  }
  return null;
}

module.exports = {
  name: "sir",
  aliases: [],
  description: "Move a specific user to a specific voice channel (mention/ID).",
  /**
   * Usage examples (no prefix):
   *  sir @user #voice-channel
   *  sir 123456789012345678 987654321098765432
   */
  async execute(message, args) {
    if (!message.guild) return;

    // Need two args: target member + target voice channel
    if (args.length < 2 && message.mentions.users.size === 0 && message.mentions.channels.size === 0) {
      return sendTemp(
        message,
        "⚠️ **Usage:** `sir @user #voice` or `sir <userId> <voiceChannelId>`",
        0xffcc00
      );
    }

    const me = message.guild.members.me;
    const author = message.member;

    // Permissions
    if (!author.permissions.has(PermissionsBitField.Flags.MoveMembers)) {
      return sendTemp(message, "⚠️ **You need the `Move Members` permission.**", 0xffcc00);
    }
    if (!me?.permissions?.has(PermissionsBitField.Flags.MoveMembers)) {
      return sendTemp(message, "❌ **I need the `Move Members` permission.**", 0xff4444);
    }

    // Resolve target member (first arg / first user mention)
    const targetMember = await resolveMember(message, args[0]);
    if (!targetMember) {
      return sendTemp(message, "❌ **Could not resolve the target user.** Mention or provide a valid ID.", 0xff4444);
    }

    // Resolve target channel (second arg / first channel mention)
    const targetChannel = await resolveVoiceChannel(message, args[1] ?? args[0]); // allow order: user first then channel
    if (!targetChannel) {
      return sendTemp(
        message,
        "❌ **Could not resolve the target voice channel.** Mention or provide a valid voice channel ID.",
        0xff4444
      );
    }

    // Bot needs perms in the target channel
    const botPermsInTarget = me.permissionsIn(targetChannel);
    if (!botPermsInTarget.has(PermissionsBitField.Flags.Connect)) {
      return sendTemp(message, "❌ **I need `Connect` permission in the target channel.**", 0xff4444);
    }
    if (!botPermsInTarget.has(PermissionsBitField.Flags.ViewChannel)) {
      return sendTemp(message, "❌ **I need `View Channel` permission in the target channel.**", 0xff4444);
    }

    // Target user must be in a voice/stage channel
    const fromVC = targetMember.voice?.channel;
    if (!fromVC) {
      return sendTemp(
        message,
        `ℹ️ **${targetMember.user.tag}** is not connected to any voice channel.`,
      );
    }

    if (fromVC.id === targetChannel.id) {
      return sendTemp(message, "ℹ️ **User is already in that voice channel.**");
    }

    // Try to move
    try {
      await targetMember.voice.setChannel(targetChannel, `sir by ${author.user.tag}`);
      return sendTemp(
        message,
        `🚚 **Move Completed**\n` +
        `• User: <@${targetMember.id}>\n` +
        `• From: <#${fromVC.id}>\n` +
        `• To:   <#${targetChannel.id}>`,
        0x00b0f4
      );
    } catch (e) {
      return sendTemp(
        message,
        "❌ **Failed to move the user.** I might lack permissions or role hierarchy prevents this.",
        0xff4444
      );
    }
  },
};
