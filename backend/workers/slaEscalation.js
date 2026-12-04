const mongoose = require('mongoose');
const { Issue } = require('../models');
const { Notification } = require('../models');
const { User } = require('../models');
const { generateAuditEntry } = require('../utils/cryptoAudit');

/**
 * SLA Escalation Worker
 *
 * Runs every 15 minutes to check for overdue tickets where:
 *   - status is not 'Solved' or 'Pending_Validation'
 *   - Date.now() > slaDeadline
 *   - escalationNotified is false  ← dedup flag: fires super-admin alert ONCE only
 *
 * When an overdue issue is found:
 *   1. Sets status = 'Escalated', isEscalated = true, escalatedAt = now
 *   2. Sets escalationNotified = true so subsequent worker runs skip it
 *   3. Looks up the department sub-admin(s) for the category (officer name in alert)
 *   4. Creates a 'sla_escalation' Notification for every super-admin
 *   5. Records an SLA_BREACH_ESCALATED audit block
 */

async function checkSLABreaches() {
  try {
    const now = new Date();

    // escalationNotified:false ensures each issue notifies super-admins exactly once.
    // We also exclude Pending_Validation so a submitted-but-not-approved fix is not
    // re-escalated while awaiting citizen review.
    const overdueIssues = await Issue.find({
      status: { $nin: ['Solved', 'Pending_Validation', 'Escalated'] },
      slaDeadline: { $lt: now },
      escalationNotified: { $ne: true },
    });

    console.log(`[SLA Worker] Found ${overdueIssues.length} overdue issues to escalate`);

    if (overdueIssues.length === 0) return;

    // Fetch super-admins once — reused for every issue
    const superAdmins = await User.find({ role: 'super-admin' }).lean();

    for (const issue of overdueIssues) {
      // ── 1. Mark escalated ────────────────────────────────────────────────
      issue.status             = 'Escalated';
      issue.isEscalated        = true;
      issue.escalatedAt        = now;
      issue.escalationNotified = true;   // dedup: never re-notify for this issue

      // ── 2. Audit block ───────────────────────────────────────────────────
      const lastHash = issue.auditLogs.length
        ? issue.auditLogs[issue.auditLogs.length - 1].currentHash
        : 'GENESIS';

      issue.auditLogs.push(generateAuditEntry({
        action:       'SLA_BREACH_ESCALATED',
        actorId:      'SYSTEM',
        actorRole:    'AUTOMATED_WORKER',
        previousHash: lastHash,
      }));

      await issue.save();
      console.log(`[SLA Worker] Escalated issue ${issue._id} — category: ${issue.category}, deadline: ${issue.slaDeadline}`);

      // ── 3. Find the assigned department sub-admin(s) for officer name ────
      const issueCategoryLower = (issue.category || '').toLowerCase();
      const deptOfficers = await User.find({ role: 'sub-admin' })
        .select('name publicId department')
        .lean();

      const assignedOfficers = deptOfficers.filter(
        (u) => (u.department || '').toLowerCase() === issueCategoryLower
      );

      const officerName = assignedOfficers.length
        ? assignedOfficers.map((u) => u.name || `#${u.publicId}`).join(', ')
        : `${issue.category} Sub-Admin`;

      // ── 4. Notify super-admins ───────────────────────────────────────────
      const postId = issue.postId || String(issue._id).slice(-8).toUpperCase();

      for (const admin of superAdmins) {
        await Notification.create({
          userId:  admin._id,
          type:    'sla_escalation',
          text:    `⚠️ SLA Breached — Issue #${postId} "${issue.title}" (${issue.category}) exceeded its SLA deadline and was not resolved on time by ${officerName}. Severity: ${issue.severityLevel || 'Medium'}.`,
          issueId: issue._id,
          isRead:  false,
        }).catch((err) =>
          console.error(`[SLA Worker] Failed to notify super-admin ${admin._id}:`, err.message)
        );
      }

      // ── 5. Also notify the department sub-admin(s) of the escalation ─────
      for (const officer of assignedOfficers) {
        await Notification.create({
          userId:  officer._id,
          type:    'sla_escalation',
          text:    `🚨 Issue #${postId} "${issue.title}" in your department (${issue.category}) has been escalated to Super Admin after missing the SLA deadline. Please resolve it immediately.`,
          issueId: issue._id,
          isRead:  false,
        }).catch((err) =>
          console.error(`[SLA Worker] Failed to notify officer ${officer._id}:`, err.message)
        );
      }
    }

    console.log(`[SLA Worker] Escalation complete — ${overdueIssues.length} issue(s) processed`);
  } catch (error) {
    console.error('[SLA Worker] Error:', error.message);
  }
}

/**
 * Start the SLA worker as an in-process interval.
 * Called by server.js after app.listen() — mongoose is already connected.
 * @returns {NodeJS.Timeout}
 */
function startSlaWorker() {
  console.log('[SLA Worker] Starting in-process SLA escalation worker (15 min interval)');
  checkSLABreaches();
  const id = setInterval(checkSLABreaches, 15 * 60 * 1000);
  return id;
}

// Run immediately if called directly (standalone mode)
if (require.main === module) {
  require('dotenv').config();
  mongoose.connect(process.env.MONGO_URI)
    .then(() => {
      console.log('[SLA Worker] Connected to MongoDB');
      return checkSLABreaches();
    })
    .then(() => mongoose.disconnect())
    .then(() => {
      console.log('[SLA Worker] Disconnected from MongoDB');
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { checkSLABreaches, startSlaWorker };
