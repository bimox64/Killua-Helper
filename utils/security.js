// utils/security.js
const sqlite3 = require('sqlite3').verbose();

/* -------------------- DB resolver (fallback) -------------------- */
function resolveDB(db) {
  if (db && typeof db.get === 'function' && typeof db.run === 'function' && typeof db.all === 'function') {
    return db;
  }
  if (!global.__SECURITY_FALLBACK_DB) {
    global.__SECURITY_FALLBACK_DB = new sqlite3.Database('./database.db');
  }
  return global.__SECURITY_FALLBACK_DB;
}

/* -------------------- helpers -------------------- */
function csvToSet(txt) {
  if (!txt) return new Set();
  return new Set(
    String(txt)
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
  );
}

function mergeCSV(oldCSV, arrToAdd) {
  const s = csvToSet(oldCSV);
  for (const v of arrToAdd) s.add(String(v).trim());
  return [...s].join(',');
}

/* -------------------- ensure row -------------------- */
/**
 * Ensure a security_config row exists for the given server.
 * Idempotent upsert that doesn't overwrite existing columns.
 */
function ensureConfigRow(serverId, db) {
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.run(
      'INSERT INTO security_config (server_id) VALUES (?) ON CONFLICT(server_id) DO NOTHING',
      [serverId],
      function (err) {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

/* -------------------- getters / setters -------------------- */
/**
 * Get security configuration for a server
 * @returns {Promise<Object>} config object (never null)
 */
async function getSecurityConfig(serverId, db) {
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.get(
      'SELECT * FROM security_config WHERE server_id = ?',
      [serverId],
      (err, row) => {
        if (err) return reject(err);
        const cfg = row || {};
        // ✅ توافق: إلى كانت logs_channel وماكاينش log_channel_id، نديرو alias
        if (cfg.logs_channel && !cfg.log_channel_id) {
          cfg.log_channel_id = cfg.logs_channel;
        }
        resolve(cfg);
      }
    );
  });
}

/**
 * Create or update security configuration (partial update)
 */
async function setSecurityConfig(serverId, config, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    const keys = Object.keys(config);
    if (keys.length === 0) return resolve();
    const setClause = keys.map(k => `${k} = ?`).join(', ');
    const values = [...keys.map(k => config[k]), serverId];
    _db.run(
      `UPDATE security_config SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
      values,
      function (err) {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

async function toggleSecurityFeature(serverId, feature, enabled, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    const field = `${feature}_enabled`;
    _db.run(
      `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
      [enabled ? 1 : 0, serverId],
      function (err) {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

async function setSecurityPunishment(serverId, feature, punishment, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    const field = `${feature}_punishment`;
    _db.run(
      `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
      [punishment, serverId],
      function (err) {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

async function setMaxViolations(serverId, feature, maxViolations, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    const field = `${feature}_max_violations`;
    _db.run(
      `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
      [maxViolations, serverId],
      function (err) {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

async function addWhitelistedMembers(serverId, feature, memberIds, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  const field = `${feature}_whitelisted_members`;
  return new Promise((resolve, reject) => {
    _db.get(`SELECT ${field} FROM security_config WHERE server_id = ?`, [serverId], (err, row) => {
      if (err) return reject(err);
      const newCSV = mergeCSV(row?.[field], memberIds);
      _db.run(
        `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
        [newCSV, serverId],
        function (e) {
          if (e) reject(e);
          else resolve();
        }
      );
    });
  });
}

async function addWhitelistedRoles(serverId, feature, roleIds, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  const field = `${feature}_whitelisted_roles`;
  return new Promise((resolve, reject) => {
    _db.get(`SELECT ${field} FROM security_config WHERE server_id = ?`, [serverId], (err, row) => {
      if (err) return reject(err);
      const newCSV = mergeCSV(row?.[field], roleIds);
      _db.run(
        `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
        [newCSV, serverId],
        function (e) {
          if (e) reject(e);
          else resolve();
        }
      );
    });
  });
}

/* -------------------- whitelist & violations -------------------- */
async function isWhitelisted(serverId, feature, userId, userRoles, db) {
  const cfg = await getSecurityConfig(serverId, db);
  const wlMembers = csvToSet(cfg[`${feature}_whitelisted_members`]);
  const wlRoles = csvToSet(cfg[`${feature}_whitelisted_roles`]);

  if (wlMembers.has(userId)) return true;
  for (const r of userRoles || []) {
    if (wlRoles.has(r)) return true;
  }
  return false;
}

async function recordViolation(serverId, userId, violationType, db) {
  const _db = resolveDB(db);
  const upsertQuery = `
    INSERT INTO security_violations (server_id, user_id, violation_type, violation_count, last_violation, created_at)
    VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT(server_id, user_id, violation_type)
    DO UPDATE SET violation_count = violation_count + 1, last_violation = CURRENT_TIMESTAMP;
  `;
  const selectQuery = `
    SELECT violation_count FROM security_violations WHERE server_id = ? AND user_id = ? AND violation_type = ?;
  `;

  try {
    await new Promise((resolve, reject) => {
      _db.run(upsertQuery, [serverId, userId, violationType], function (err) {
        if (err) return reject(err);
        resolve();
      });
    });

    const row = await new Promise((resolve, reject) => {
      _db.get(selectQuery, [serverId, userId, violationType], (err, r) => {
        if (err) return reject(err);
        resolve(r);
      });
    });

    return { userId, violationType, count: row ? row.violation_count : 0 };
  } catch (err) {
    console.error(`[DATABASE_ERROR] Failed to record violation for ${userId} in ${serverId}:`, err.message);
    return null;
  }
}

async function getViolationCount(serverId, userId, violationType, db) {
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.get(
      'SELECT violation_count FROM security_violations WHERE server_id = ? AND user_id = ? AND violation_type = ?',
      [serverId, userId, violationType],
      (err, row) => {
        if (err) reject(err);
        else resolve(row ? row.violation_count : 0);
      }
    );
  });
}

async function resetViolationCount(serverId, userId, violationType, db) {
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.run(
      'DELETE FROM security_violations WHERE server_id = ? AND user_id = ? AND violation_type = ?',
      [serverId, userId, violationType],
      function (err) {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

/* -------------------- logs channel -------------------- */
async function setLogsChannel(serverId, channelId, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.run(
      // نحتافظو بـ logs_channel ونحدّثو حتى updated_at
      'UPDATE security_config SET logs_channel = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?',
      [channelId, serverId],
      function (err) {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

module.exports = {
  // core
  getSecurityConfig,
  setSecurityConfig,
  toggleSecurityFeature,
  setSecurityPunishment,
  setMaxViolations,
  // whitelist
  addWhitelistedMembers,
  addWhitelistedRoles,
  isWhitelisted,
  // violations
  recordViolation,
  getViolationCount,
  resetViolationCount,
  // logs
  setLogsChannel,
  // (اختياري) تصدير ensureConfigRow إذا بغيت تستعملها خارجياً
  ensureConfigRow,
};
