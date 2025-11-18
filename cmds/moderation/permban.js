// cmds/moderation/permban.js
const { EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    name: 'permban',
    aliases: ['pban', 'permaban'],
    description: 'Ban a user permanently and add them to the auto-ban watchlist.',
    usage: 'permban <user|id> [reason]',

    async execute(message, args, client, db) {

        // ⛔ تحقق من الصلاحيات
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return message.reply('❌ ليس لديك صلاحية **Ban Members**.');
        }

        const target = args[0];
        if (!target) {
            return message.reply('❌ **عفاك دخل user أو ID**\nاستعمال: `permban <user|id> [reason]`');
        }

        // نخرّجو ID نقي (من mention أو raw id)
        const userId = target.replace(/[<@!>]/g, '');

        const reason = args.slice(1).join(" ") || "No reason provided";

        let banSuccess = false;

        // 🧨 نحاول ندير BAN (ولكن حتى إلا فشل غادي نكمل للإضافة فـ perma_bans)
        try {
            await message.guild.members.ban(userId, {
                reason: `Permanent Ban: ${reason}`
            });
            banSuccess = true;
        } catch (err) {
            // ما نرجعوش الرد من هنا، غير نسجلو فـ banSuccess بلي فشل
            console.warn(`[permban] Failed to ban ${userId} in guild ${message.guild.id}:`, err.message);
        }

        // 📝 نضيفو/نحدّثو السطر فـ جدول perma_bans
        db.run(
            `
            INSERT INTO perma_bans (guild_id, user_id, reason)
            VALUES (?, ?, ?)
            ON CONFLICT(guild_id, user_id)
            DO UPDATE SET reason = excluded.reason
            `,
            [message.guild.id, userId, reason],
            (err) => {
                if (err) {
                    console.error('[permban] DB error while inserting perma_bans:', err);
                }
            }
        );

        // 🧾 EMBED ديال الرد
        const embed = new EmbedBuilder()
            .setColor('#ff0000')
            .setTitle('🔨 Permanent Ban Watchlist')
            .setDescription(
                `**User:** <@${userId}> \`(${userId})\`\n` +
                `**Reason:** ${reason}`
            )
            .addFields(
                {
                    name: 'Ban Status',
                    value: banSuccess
                        ? '✅ User has been **banned now**.'
                        : '⚠️ ماقدرتش ندير BAN دابا (ممكن راه مباند من قبل أو ما بقاش فالسيرفر).\nولكن راه تزاد فـ **لائحة permban** ✅'
                },
                {
                    name: 'Watchlist',
                    value: '🛡 هذا المستخدم الآن تحت **مراقبة البوت**.\nإلى تحيد عليه البان، البوت غادي يرجّع ليه البان أوتوماتيكياً.'
                }
            )
            .setFooter({ text: 'Killua Permanent Ban System' })
            .setTimestamp();

        return message.reply({ embeds: [embed] });
    }
};
