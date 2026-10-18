# Backup discipline

design/ lives outside the git repository, so an editing accident there is unrecoverable.
On 2026-10-11 a careless line-range splice cut check.mjs from 572 lines to 258 and no copy
existed anywhere: not in git, not in a shadow copy, not in the recycle bin.

Rule: before a structural edit to any file under design/, copy it to design/.backup/.
The helper design/backup.mjs does this for one file or the whole tree.

Snapshots of the whole tree are written next to the project as design-backup-<timestamp>/.
