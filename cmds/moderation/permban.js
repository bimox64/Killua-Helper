// cmds/moderation/permban.js
const { EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'permban',
    aliases: ['pban', 'permaban'],
    description: 'Ban a user permanently and add them to the auto-ban watchlist.',
    usage: 'permban <user|id> [reason]',

    async execute(message, args, client, db) {

        if (!message.member.permissions.has('BanMembers')) {
            return message.reply('❌ ليس لديك صلاحية Ban Members');
        }

        const target = args[0];
        if (!target) {
            return message.reply('❌ **عفاك دخل user أو ID**');
        }

        const reason = args.slice(1).join(" ") || "No reason provided";

        // Ban the user
        try {
            await message.guild.members.ban(target, { reason: `Permanent Ban: ${reason}` });
        } catch (err) {
            return message.reply('❌ ماقدرتش نبّانيو. ممكن ما لقيتوش فالسيرفر.');
        }

        // Add to perma_bans DB
        db.run(
            `INSERT OR IGNORE INTO perma_bans (guild_id, user_id, reason)
             VALUES (?, ?, ?)`,
            [message.guild.id, target.replace(/[<@!>]/g, ''), reason]
        );

        const embed = new EmbedBuilder()
            .setColor('#ff0000')
            .setTitle('🔨 Permanent Ban Applied')
            .setDescription(`**User:** <@${target.replace(/[<@!>]/g, '')}>\n**Reason:** ${reason}`)
            .addFields({ name: 'Status', value: 'Added to auto-reban watchlist' })
            .setFooter({ text: 'Killua Protection System' });

        return message.reply({ embeds: [embed] });
    }
};
