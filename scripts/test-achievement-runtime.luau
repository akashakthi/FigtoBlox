-- Run in client-1 after real mouse clicks on both Claims and ScrollNext.
local screen
for _,s in ipairs(game.Players.LocalPlayer.PlayerGui:GetChildren())do
 if s:GetAttribute("FW_LiveTransfer")=="lt_9b99363d23642b5e7b1b2f4230c9b49ae61d537f8fd749a6"then screen=s end
end
assert(screen,"Canonical achievement screen missing")
local root=screen.Achievement_Native_Test
local list=root.AchievementList
local sidebar=root.CategoryList
local control=assert(screen:FindFirstChild("FTB_NativeAchievementDemo"))
local claims={}
for _,n in ipairs(root:GetDescendants())do if n:IsA("GuiButton")and n.Name:match("^Claim_")then claims[#claims+1]=n end end
local result={}
result.mouseClaimsBoth=#claims==2 and claims[1]:GetAttribute("FTB_Claimed")==true and claims[2]:GetAttribute("FTB_Claimed")==true
task.wait(.35)
local maximum=list.AbsoluteCanvasSize.Y-list.AbsoluteWindowSize.Y
result.mouseScrollToBottom=maximum>0 and math.abs(list.CanvasPosition.Y-maximum)<.1
control:Fire("Reset");task.wait(.05)
result.reset=list.CanvasPosition.Y==0 and claims[1].ButtonLabel.Text=="Claim"and claims[2].ButtonLabel.Text=="Claim"and not root.PrototypeToast.Visible
screen:SetAttribute("FTB_ReducedMotion",true);control:Fire("ScrollNext");task.wait(.02)
result.reducedInstant=math.abs(list.CanvasPosition.Y-maximum)<.1
control:Fire("Reset");screen:SetAttribute("FTB_ReducedMotion",false)
control:Fire("ScrollNext");control:Fire("ScrollNext");control:Fire("ScrollNext");task.wait(.35)
result.rapidClamp=list.CanvasPosition.Y>=0 and list.CanvasPosition.Y<=maximum+.1
local leftMax=sidebar.AbsoluteCanvasSize.Y-sidebar.AbsoluteWindowSize.Y
sidebar.CanvasPosition=Vector2.new(0,leftMax);task.wait(.2)
result.sidebarScroll=leftMax>0 and math.abs(sidebar.CanvasPosition.Y-leftMax)<.1
local thumb=root["Sidebar scroll thumb"]
local designTop=(thumb.AbsolutePosition.Y-root.AbsolutePosition.Y)/root.AbsoluteSize.Y*1080
result.thumbAligned=math.abs(designTop-(166+506))<.1
local loaded,total=0,0
for attempt=1,20 do
 loaded,total=0,0
 for _,n in ipairs(root:GetDescendants())do if n:IsA("ImageLabel")then total+=1;if n.IsLoaded then loaded+=1 end end end
 if loaded==total then break end;task.wait(.1)
end
result.allArtworkLoaded=total==28 and loaded==total
result.oneClock=screen:GetAttribute("FTB_MotionConnections")==1
local lines=0
for _,n in ipairs(root:GetDescendants())do if n:IsA("TextLabel")and n.Name=="Category title line 2"then lines+=1 end end
result.nativeSecondLines=lines==3
control:Fire("Reset");control:Fire("Claim",claims[1].Name);control:Fire("Claim",claims[1].Name);task.wait(.02)
result.claimIdempotent=claims[1].ButtonLabel.Text=="Claimed"and claims[1]:GetAttribute("FTB_Claimed")==true
control:Fire("Reset");task.wait(.05)
result.finalReset=list.CanvasPosition.Y==0 and sidebar.CanvasPosition.Y==0 and not screen:GetAttribute("FTB_ReducedMotion")
for name,passed in pairs(result)do assert(passed,"Achievement check failed: "..name)end
return {checks=result,loaded=loaded,total=total,viewport={workspace.CurrentCamera.ViewportSize.X,workspace.CurrentCamera.ViewportSize.Y},rootSize={root.AbsoluteSize.X,root.AbsoluteSize.Y},rev=screen:GetAttribute("FW_LiveRev")}
