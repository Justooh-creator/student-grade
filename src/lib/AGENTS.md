# src/lib project rules
- Monitoring: devices report through src/lib/monitor.ts (offline queue, noise skipped) to the report_incident RPC; only alertDeveloper/pushToDevelopers send developer pushes. Backups are SQL-only (run_school_backups on pg_cron) and store the app's own backup-file format so Restore from backup reads them; never move them to a server route, which would need publishing.
