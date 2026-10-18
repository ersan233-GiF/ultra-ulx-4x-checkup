if ulx and ulx._ultra then return end
ULib = ULib or {}
ulx = ulx or {}
ulx._ultra = true
Msg("[ULX] " .. (ULib.ulx_lang and ULib.ulx_lang.T("init_cl_loading") or "客户端模块加载中...") .. " (" .. os.date("%H:%M:%S") .. ")\n")
include("ulx/shared/manifest.lua")
ulx.loadCore()
local failedModules = ulx.loadModules()
if #failedModules > 0 then
	for _, f in ipairs( failedModules ) do ErrorNoHalt( "[ULX] Client module failed: " .. f .. "\n" ) end
end
include("ulx/server/end.lua")
local needs_auth = {}
hook.Add("OnEntityCreated", "ULibPlayerAuthCheck", function(ent)
	if not ent:IsPlayer() then return end
	-- When OnEntityCreated fires the player is not fully initialized and UserID() can return -1
	-- or an invalid value. Wait one frame for the UserID to be assigned before matching
	timer.Simple(0, function()
		if not IsValid(ent) then return end
		local uid = ent:UserID()
		if needs_auth[uid] then
			hook.Call(ULib.HOOK_UCLAUTH, _, ent)
			needs_auth[uid] = nil
		end
	end)
end, HOOK_MONITOR_HIGH)
hook.Add("InitPostEntity", "ULibLocalPlayerReady", function()
	if LocalPlayer():IsValid() then
		hook.Call(ULib.HOOK_LOCALPLAYERREADY, _, LocalPlayer())
		RunConsoleCommand("ulib_cl_ready")
	end
end, HOOK_MONITOR_HIGH)
function authPlayerIfReady(ply, userid)
	if ply and ply:IsValid() then
		hook.Call(ULib.HOOK_UCLAUTH, _, ply)
	else
		needs_auth[userid] = true
	end
end
