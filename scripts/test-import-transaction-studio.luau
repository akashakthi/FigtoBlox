local Http=game:GetService("HttpService")
local source=Http:GetAsync("http://127.0.0.1:8792/init.server"):gsub("\r","")
local wrapper=assert(source:match("(local function importByCode%(code, liveRequest%).-)\nend\nFTBAssets.Setup")).."\nend\n"
local history=game:GetService("ChangeHistoryService")
local baseline=assert(history:TryBeginRecording("FigtoBlox transaction fixture"))
local marker=Instance.new("Folder");marker.Name="FTB_Transaction_Probe";marker.Parent=game.ServerStorage
history:FinishRecording(baseline,Enum.FinishRecordingOperation.Commit)
local factory=assert(loadstring("local FTBImportBusy=false;local FTBAssets={Record=function()end};local importByCodeUnsafe,marker=...;\n"..wrapper.."return importByCode"))
local function unsafe(mode,_,begin)
 begin({root={name="Transaction Probe"}})
 marker.Name="FTB_Transaction_Modified"
 local child=Instance.new("Folder");child.Name="TemporaryImport";child.Parent=marker
 if mode=="throw"then error("Injected import failure")end
 if mode=="reject"then return false,"Injected validation rejection"end
 return true,"Applied"
end
local importer=factory(unsafe,marker)
local ok,result=pcall(function()
 for _,mode in ipairs({"throw","reject"})do
  local success,message=importer(mode)
  assert(not success and message:find("rolled back",1,true),message)
  assert(marker.Name=="FTB_Transaction_Probe" and not marker:FindFirstChild("TemporaryImport"),"Rollback did not restore data model")
 end
 local success,message=importer("success");assert(success,message)
 local h=game:GetService("ChangeHistoryService");local can,name=h:GetCanUndo();assert(can and name=="FigtoBlox import","Expected own undo entry, found "..tostring(name))
 h:Undo();assert(marker.Name=="FTB_Transaction_Probe" and not marker:FindFirstChild("TemporaryImport"),"Undo failed")
 h:Redo();assert(marker.Name=="FTB_Transaction_Modified" and marker:FindFirstChild("TemporaryImport"),"Redo failed")
 h:Undo()
 return {throwRollback=true,rejectRollback=true,commitUndoRedo=true}
end)
marker:Destroy();assert(ok,result);return result
