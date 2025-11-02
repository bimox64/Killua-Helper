// events/voiceStateUpdate.js
const { ChannelType } = require('discord.js');

module.exports = {
  name: 'voiceStateUpdate',
  async execute(oldState, newState, db) {
    try {
      // نستخرجو الـ guild من الحالة الجديدة أو القديمة بشكل آمن
      const guild = newState?.guild || oldState?.guild;
      if (!guild) return;

      // (اختياري) Guard: إلا كانت 24/7 شاعلة فالسيرفر، ما نديروش حتى لوجيك ثقيل
      // (ما كاين حتى منطق ديال الخروج هنا، غير باش نبقاو on-safe side)
      if (global.__stayvc?.has(guild.id)) {
        // نقدر غير نكمّلو تحديث العداد أو نخرجو. خليتها مكملة حيث ما عندناش leave logic هنا.
        // إذا بغيتي توقف التحديث نهائياً أثناء 24/7، فعّل السطر التالي:
        // return;
      }

      // نجيب الإعداد من SQLite
      db.get(
        'SELECT channel_id FROM voice_state_channels WHERE server_id = ?',
        [guild.id],
        async (err, row) => {
          if (err) {
            console.error('Error checking voice state channel:', err);
            return;
          }
          if (!row || !row.channel_id) return;

          try {
            // نجيب القناة بصيغة طريّة
            const voiceStateChannel = await guild.channels
              .fetch(row.channel_id)
              .catch(() => null);

            // إلا تحيدات القناة ولا تبدلات لنوع آخر، نحيد السطر من DB
            if (!voiceStateChannel || voiceStateChannel.type !== ChannelType.GuildVoice) {
              db.run('DELETE FROM voice_state_channels WHERE server_id = ?', [guild.id], (e) => {
                if (e) console.error('DB cleanup error (voice_state_channels):', e);
              });
              console.log(
                `Voice state channel was deleted/invalid for server ${guild.name}, cleaned up database.`
              );
              return;
            }

            // نحسبو عدد الناس فصوت (لايف)
            const voiceCount = guild.members.cache.filter(m => m.voice?.channelId).size;

            // نحدّث اسم القناة
            await voiceStateChannel
              .setName(`🔉・Voice: ${voiceCount}`)
              .catch(() => {});
          } catch (error) {
            console.error('Error updating voice state channel:', error);
          }
        }
      );
    } catch (error) {
      console.error('Error in voiceStateUpdate event:', error);
    }
  },
};
