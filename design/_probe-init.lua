if ulx and ulx._ultra then return end
ULib = ULib or {}
ulx = ulx or {}
ulx._ultra = true
if not ULib.consoleCommand then ULib.consoleCommand = game.ConsoleCommand end
file.CreateDir("ulib")
file.CreateDir("ultra_ulx")
include("ulx/shared/manifest.lua")
ulx.loadCore()
local failedModules = ulx.loadModules()
if #failedModules > 0 then
	for _, f in ipairs( failedModules ) do ErrorNoHalt( "[ULX] Server module failed: " .. f .. "\n" ) end
end
include("ulx/server/end.lua")
Msg("// Ultra ULX v" .. ulx.VERSION .. " " .. ULib.ulx_lang.T("init_ready") .. " | ULX v" .. (ulx.BASE_ULX or "3.81") .. " | ULib v" .. string.format("%.2f", ULib.VERSION) .. " | by Team Ulysses & ersan233-GiF (" .. os.date("%H:%M:%S") .. ") //\n")
AddCSLuaFile("ulx/cl_init.lua")
local sharedClientFiles = {
	"ulx/shared/defines.lua", "ulx/shared/misc.lua", "ulx/shared/util.lua",
	"ulx/shared/hook.lua", "ulx/shared/tables.lua", "ulx/shared/player.lua",
	"ulx/shared/messages.lua", "ulx/shared/commands.lua", "ulx/shared/sh_ucl.lua",
	"ulx/shared/plugin.lua", "ulx/shared/cami_global.lua", "ulx/shared/cami_ulib.lua",
	"ulx/shared/ulx_base.lua",
}
for _, f in ipairs(sharedClientFiles) do AddCSLuaFile(f) end
local cl_client = file.Find("ulx/client/*.lua", "LUA")
for _, f in ipairs(cl_client) do AddCSLuaFile("ulx/client/" .. f) end
for _, f in ipairs(cl_modules)  do AddCSLuaFile("ulx/modules/cl/" .. f) end
for _, f in ipairs(sh_modules)  do if moduleEnabled("sh", f) then AddCSLuaFile("ulx/modules/sh/" .. f) end end
AddCSLuaFile( "ulx/items/init.lua" )
for _, f in ipairs( ulx.ITEM_FILES ) do
	AddCSLuaFile( "ulx/items/" .. f )
end
-- Server language: used for log output only. Client messages are rendered by each client
if SERVER then
    ULib.ulx_lang.switch( "zh-cn" )
end
