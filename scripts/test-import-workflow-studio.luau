-- Runs production import functions against an isolated code using local fixture data.
-- This exercises importer code; it does not prove the installed plugin was reloaded.
local Http=game:GetService("HttpService")
local host=Instance.new("Folder");host.Name="FTB_Importer_Test_Modules";host.Parent=game.ServerStorage
local source=Http:GetAsync("http://127.0.0.1:8792/init.server")
local cutoff=assert(source:find("FTBAssets.Setup(plugin,importByCode)",1,true))
source=source:sub(1,cutoff-1).."\nreturn importByCode"
for _,name in ipairs({"MotionMath","MotionRuntime","MotionTrove","MotionInstaller","LayoutMath","PolishRuntime","PolishInstaller","AssetPanel","ImportContract"})do
 local module=Instance.new("ModuleScript");module.Name=name;module.Source=Http:GetAsync("http://127.0.0.1:8792/"..name);module.Parent=host
end
local code="FTB_POLISH_IMPORT_TEST"
local function ours(g)return g:GetAttribute("FW_Code")==code or g:GetAttribute("FTB_SourceCode")==code end
for _,g in ipairs(game.StarterGui:GetChildren())do assert(not ours(g),"Prior fixture exists; inspect before retrying")end
local factory=assert(loadstring(source));setfenv(factory,setmetatable({script=host,plugin={GetSetting=function()return nil end}},{__index=getfenv()}))
local importer=factory()
local ok,result=pcall(function()
 local bp=Http:JSONDecode(Http:GetAsync("http://127.0.0.1:8790/import/POLISH1"));bp.code=code;bp.importPolicy="merge"
 local success,message=importer(Http:JSONEncode(bp));assert(success,message)
 local function imports()local out={}for _,g in ipairs(game.StarterGui:GetChildren())do if ours(g)then table.insert(out,g)end end return out end
 local first=imports()[1];assert(first and first:FindFirstChild("FigtoBloxLayout"),"Layout runtime missing from production import")
 local userScript=Instance.new("LocalScript");userScript.Name="DeveloperScript";userScript.Source="-- preserved fixture";userScript.Enabled=false;userScript.Parent=first
 bp.importPolicy="merge";success,message=importer(Http:JSONEncode(bp));assert(success,message);assert(#imports()==1 and userScript.Parent==first,"Merge changed identity/developer script")
 bp.importPolicy="keepBoth";success,message=importer(Http:JSONEncode(bp));assert(success,message);assert(#imports()==2,"Keep Both did not create a copy")
 bp.importPolicy="cancel";success,message=importer(Http:JSONEncode(bp));assert(not success and #imports()==2,"Cancel changed imports")
 bp.importPolicy="replace";success,message=importer(Http:JSONEncode(bp));assert(success,message);assert(#imports()==2 and userScript.Parent==first,"Replace lost developer script or duplicated source")
 local scrolls={}
 for _,n in ipairs(first:GetDescendants())do if n:IsA("ScrollingFrame")then table.insert(scrolls,{name=n.Name,dynamic=n:GetAttribute("FTB_DynamicCanvas"),canvasY=n.CanvasSize.Y.Offset})end end
 return {productionImport=true,merge=true,keepBoth=true,cancel=true,replace=true,developerScriptPreserved=true,scrolls=scrolls}
end)
for _,g in ipairs(game.StarterGui:GetChildren())do if ours(g)then g:Destroy()end end
host:Destroy();assert(ok,result);return result
