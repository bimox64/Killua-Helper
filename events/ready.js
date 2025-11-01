// events/ready.js
const { Events, ActivityType } = require('discord.js');
const { loadHomeEmojis } = require('../utils/emoji'); // ✅ إضافة

module.exports = {
    name: Events.ClientReady,
    once: true,
    async execute(client, db) {
        console.log(`✅ Logged in as ${client.user.tag}`);

        // 🟢 حالة البوت
        client.user.setPresence({
            status: 'idle', // online | idle | dnd | invisible
            activities: [{
                type: ActivityType.Custom,
                name: `𝑲𝒊𝒍𝒍𝒖𝒂 ™`,
                state: `𝐌𝐲  𝐏𝐫𝐞𝐟𝐢𝐱   [ + ]`,
            }],
        });

        // ✅ تحميل إيموجيز السيرفر الأصلي للحل A
        if (process.env.EMOJI_HOME_GUILD_ID) {
            await loadHomeEmojis(client, process.env.EMOJI_HOME_GUILD_ID);
        } else {
            console.warn('⚠️ EMOJI_HOME_GUILD_ID not set. External emojis disabled.');
        }

        // Check for expired warnings every 10 minutes
        setInterval(() => {
            db.all('SELECT * FROM active_warnings WHERE expires_at <= ?', [new Date().toISOString()], async (err, warnings) => {
                if (err) {
                    console.error('Error fetching expired warnings:', err);
                    return;
                }

                for (const warning of warnings) {
                    try {
                        // ✅ تحقق واش البوت باقي فالسيرفر
                        const guild = client.guilds.cache.get(warning.guild_id);
                        if (!guild) {
                            db.run('DELETE FROM active_warnings WHERE id = ?', [warning.id], (e) => {
                                if (e) console.error('DB delete orphan warning (no guild) error:', e);
                            });
                            continue;
                        }

                        // ✅ حاول تجيب العضو، إلا ما كاينش نحيد التحذير
                        let member;
                        try {
                            member = await guild.members.fetch(warning.user_id);
                        } catch {
                            db.run('DELETE FROM active_warnings WHERE id = ?', [warning.id], (e) => {
                                if (e) console.error('DB delete orphan warning (no member) error:', e);
                            });
                            continue;
                        }

                        // ✅ نفس الكود الأصلي للإعدادات
                        const settings = await new Promise((resolve) => {
                            db.get('SELECT * FROM warn_settings WHERE guild_id = ?', [warning.guild_id], (err, row) => resolve(row));
                        });

                        if (member && settings) {
                            const roleToRemove = getWarningRole(settings, warning.warning_level);
                            if (roleToRemove && member.roles.cache.has(roleToRemove)) {
                                try {
                                    await member.roles.remove(roleToRemove, 'Warning expired');
                                } catch (roleErr) {
                                    console.error(`Failed to remove role ${roleToRemove} from ${member.user.id}:`, roleErr);
                                }
                            }
                        }

                        db.run('DELETE FROM active_warnings WHERE id = ?', [warning.id]);

                    } catch (error) {
                        console.error(`Error processing expired warning for user ${warning.user_id}:`, error);
                    }
                }
            });
        }, 600000); // 10 minutes
    },
};
