// cmds/moderation/unpermban.js
const { EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
  name: 'unpermban',
  aliases: ['unpban', 'unwatchban'],
  description: 'Remove user from perma-ban watchlist (stop auto re-ban)',

  /**
   * @param {import('discord.js').Message} message
   * @param {string[]} args
   * @param {import('discord.js').Client} client
   * @param {import('sqlite3').Database} db
   */
  async execute(message, args, client, db) {
    // ⛔ Guild only
    if (!message.guild) return;

    // ⛔ Check permission
    if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor('Red')
            .setDescription('🚫 ما عندكش صلاحية **Ban Members** باش تستعمل هاد الأمر.')
        ]
      });
    }

    const targetArg = args[0];
    if (!targetArg) {
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor('Yellow')
            .setDescription('⚠️ الاستعمال: `unpermban <@user|userID>`')
        ]
      });
    }

    // نستخرجو ID من منشن ولا سترينگ
    const idMatch = targetArg.match(/^<@!?(\d+)>$/);
    const targetId = idMatch ? idMatch[1] : targetArg;

    if (!/^\d{16,20}$/.test(targetId)) {
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor('Yellow')
            .setDescription('⚠️ هاد **ID** ماشي صالح.')
        ]
      });
    }

    const guild = message.guild;

    // نحيدوه من جدول perma_bans
    db.run(
      'DELETE FROM perma_bans WHERE guild_id = ? AND user_id = ?',
      [guild.id, targetId],
      function (err) {
        if (err) {
          console.error('[UNPERMA_BAN] DB error:', err);
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('Red')
                .setDescription('❌ وقع مشكل فالداتا بيز منين بغيت نحيدو من اللائحة.')
            ]
          });
        }

        const deleted = this.changes || 0;

        if (deleted === 0) {
          // ما كانش أصلاً فـ perma_bans
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('Orange')
                .setTitle('ℹ️ Not in Perma-Ban List')
                .setDescription(
                  [
                    `👤 **User ID:** \`${targetId}\``,
                    '',
                    'ما لقيتوش مسجّل فـ لائحة **perma_ban** ديال هاد السيرفر.',
                    'يعني البوت ما كانش غادي يرجّع ليه البان أوتوماتيكيا.'
                  ].join('\n')
                )
            ]
          });
        }

        // تحيّد بنجاح من اللائحة
        const embed = new EmbedBuilder()
          .setColor('Green')
          .setTitle('✅ Removed from Perma-Ban List')
          .setDescription(
            [
              `👤 **User ID:** \`${targetId}\``,
              `🛡️ **Guild:** ${guild.name} (\`${guild.id}\`)`,
              '',
              '⛔ البوت **ما بقاش** غادي يرجّع ليه البان أوتوماتيكيا إلا شي واحد حيد ليه البان مستقبلاً.',
              '',
              '> ملاحظة: هاد الأمر غير كيشدو من *لائحة المراقبة*،',
              '> إلا كان مازال مبانيو دابا، خاصك تديرلو Unban من /ban list ولا من إعدادات السيرفر.'
            ].join('\n')
          )
          .setTimestamp()
          .setFooter({ text: 'Perma-ban system • Killua Helper' });

        return message.reply({ embeds: [embed] });
      }
    );
  },
};
