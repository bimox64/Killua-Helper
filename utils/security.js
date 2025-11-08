// utils/security.js
const sqlite3 = require('sqlite3').verbose();

/* ✅ NEW: fallback resolver — ما يبدّل حتى شي API */
function resolveDB(db) {
  if (db && typeof db.get === 'function' && typeof db.run === 'function' && typeof db.all === 'function') {
    return db;
  }
  if (!global.__SECURITY_FALLBACK_DB) {
    global.__SECURITY_FALLBACK_DB = new sqlite3.Database('./database.db');
  }
  return global.__SECURITY_FALLBACK_DB;
}

/**
 * Ensure a security_config row exists for the given server.
 * Uses an idempotent upsert that does not overwrite existing columns.
 */
function ensureConfigRow(serverId, db) {
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.run(
      'INSERT INTO security_config (server_id) VALUES (?) ON CONFLICT(server_id) DO NOTHING',
      [serverId],
      function(err) {
        if (err) reject(err); else resolve();
      }
    );
  });
}

/**
 * Get security configuration for a server
 * @param {string} serverId - The server ID
 * @param {sqlite3.Database} db - Database connection
 * @returns {Promise<Object>} Security configuration object
 */
async function getSecurityConfig(serverId, db) {
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.get(
      'SELECT * FROM security_config WHERE server_id = ?',
      [serverId],
      (err, row) => {
        if (err) {
          reject(err);
        } else {
          const cfg = row || null;
          // ✅ توافق تلقائي: إذا كانت logs_channel وماكاينش log_channel_id
          if (cfg && cfg.logs_channel && !cfg.log_channel_id) {
            cfg.log_channel_id = cfg.logs_channel;
          }
          resolve(cfg);
        }
      }
    );
  });
}

/**
 * Create or update security configuration for a server
 * @param {string} serverId - The server ID
 * @param {Object} config - Configuration object
 * @param {sqlite3.Database} db - Database connection
 * @returns {Promise<void>}
 */
async function setSecurityConfig(serverId, config, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    const setClause = Object.keys(config).map(key => `${key} = ?`).join(', ');
    const values = [...Object.values(config), serverId];
    _db.run(
      `UPDATE security_config SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
      values,
      function(err) {
        if (err) reject(err); else resolve();
      }
    );
  });
}

/**
 * Enable/disable a specific security feature
 */
async function toggleSecurityFeature(serverId, feature, enabled, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    const field = `${feature}_enabled`;
    _db.run(
      `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
      [enabled ? 1 : 0, serverId],
      function(err) {
        if (err) reject(err); else resolve();
      }
    );
  });
}

/**
 * Set punishment type for a security feature
 */
async function setSecurityPunishment(serverId, feature, punishment, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    const field = `${feature}_punishment`;
    _db.run(
      `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
      [punishment, serverId],
      function(err) {
        if (err) reject(err); else resolve();
      }
    );
  });
}

/**
 * Set max violations before punishment
 */
async function setMaxViolations(serverId, feature, maxViolations, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    const field = `${feature}_max_violations`;
    _db.run(
      `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
      [maxViolations, serverId],
      function(err) {
        if (err) reject(err); else resolve();
      }
    );
  });
}

/**
 * Add whitelisted members for a security feature
 */
async function addWhitelistedMembers(serverId, feature, memberIds, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  const field = `${feature}_whitelisted_members`;
  return new Promise((resolve, reject) => {
    _db.get(
      `SELECT ${field} FROM security_config WHERE server_id = ?`,
      [serverId],
      (err, row) => {
        if (err) {
          reject(err);
          return;
        }

        let currentMembers = [];
        if (row && row[field]) {
          currentMembers = row[field].split(',').filter(id => id.trim());
        }

        const updatedMembers = [...new Set([...currentMembers, ...memberIds.map(String)])];
        const membersString = updatedMembers.join(',');

        _db.run(
          `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
          [membersString, serverId],
          function(err2) {
            if (err2) reject(err2); else resolve();
          }
        );
      }
    );
  });
}

/**
 * Add whitelisted roles for a security feature
 */
async function addWhitelistedRoles(serverId, feature, roleIds, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  const field = `${feature}_whitelisted_roles`;
  return new Promise((resolve, reject) => {
    _db.get(
      `SELECT ${field} FROM security_config WHERE server_id = ?`,
      [serverId],
      (err, row) => {
        if (err) {
          reject(err);
          return;
        }

        let currentRoles = [];
        if (row && row[field]) {
          currentRoles = row[field].split(',').filter(id => id.trim());
        }

        const updatedRoles = [...new Set([...currentRoles, ...roleIds.map(String)])];
        const rolesString = updatedRoles.join(',');

        _db.run(
          `UPDATE security_config SET ${field} = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?`,
          [rolesString, serverId],
          function(err2) {
            if (err2) reject(err2); else resolve();
          }
        );
      }
    );
  });
}

/**
 * Check if a user is whitelisted for a security feature
 */
async function isWhitelisted(serverId, feature, userId, userRoles, db) {
  const _db = resolveDB(db);
  const row = await new Promise((resolve, reject) => {
    _db.get(
      `SELECT ${feature}_whitelisted_members, ${feature}_whitelisted_roles FROM security_config WHERE server_id = ?`,
      [serverId],
      (err, row) => {
        if (err) return reject(err);
        resolve(row);
      }
    );
  });

  if (!row) return false;

  const wlMembers = (row[`${feature}_whitelisted_members`] || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  if (wlMembers.includes(String(userId))) return true;

  const wlRoles = (row[`${feature}_whitelisted_roles`] || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  const roles = Array.isArray(userRoles) ? userRoles.map(String) : [];
  return roles.some(r => wlRoles.includes(r));
}

/**
 * Record a security violation
 */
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
      _db.run(upsertQuery, [serverId, userId, violationType], function(err) {
        if (err) return reject(err);
        resolve();
      });
    });

    const row = await new Promise((resolve, reject) => {
      _db.get(selectQuery, [serverId, userId, violationType], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });

    return { userId, violationType, count: row ? row.violation_count : 0 };

  } catch (err) {
    console.error(`[DATABASE_ERROR] Failed to record violation for ${userId} in ${serverId}:`, err.message);
    return null; // Return null on failure
  }
}

/**
 * Get violation count for a user
 */
async function getViolationCount(serverId, userId, violationType, db) {
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.get(
      'SELECT violation_count FROM security_violations WHERE server_id = ? AND user_id = ? AND violation_type = ?',
      [serverId, userId, violationType],
      (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row ? row.violation_count : 0);
        }
      }
    );
  });
}

/**
 * Reset violation count for a user
 */
async function resetViolationCount(serverId, userId, violationType, db) {
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.run(
      'DELETE FROM security_violations WHERE server_id = ? AND user_id = ? AND violation_type = ?',
      [serverId, userId, violationType],
      function(err) {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      }
    );
  });
}

/**
 * Set logs channel for security events
 */
async function setLogsChannel(serverId, channelId, db) {
  await ensureConfigRow(serverId, db);
  const _db = resolveDB(db);
  return new Promise((resolve, reject) => {
    _db.run(
      'UPDATE security_config SET logs_channel = ?, updated_at = CURRENT_TIMESTAMP WHERE server_id = ?',
      [channelId, serverId],
      function(err) {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      }
    );
  });
}

module.exports = {
  getSecurityConfig,
  setSecurityConfig,
  toggleSecurityFeature,
  setSecurityPunishment,
  setMaxViolations,
  addWhitelistedMembers,
  addWhitelistedRoles,
  isWhitelisted,
  recordViolation,
  getViolationCount,
  resetViolationCount,
  setLogsChannel,
  ensureConfigRow,
};
