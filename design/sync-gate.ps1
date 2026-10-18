# design/audit-all.mjs is the master. tools/ is the working copy the repository runs, and it is
# inside the repository, so it drifts every time the master changes. This copies it across.
#
#   pwsh -File sync-gate.ps1

$proj = "D:\程序\harness远程\ultra-ulx-4x-体检"
$repo = "E:\steam\steamapps\common\GarrysMod\garrysmod\ultra ulx 开发调试目录"

Copy-Item -LiteralPath "$proj\design\audit-all.mjs"          -Destination "$repo\tools\audit-all.mjs"          -Force
Copy-Item -LiteralPath "$proj\design\gmod-api-surface.json" -Destination "$repo\tools\gmod-api-surface.json" -Force
Write-Output "gate synced"
node "$repo\tools\audit-all.mjs" "$repo\lua"
