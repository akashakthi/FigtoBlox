-- Presentation-only adapter for this reference fixture. No remotes, rewards or persistence.
local TweenService=game:GetService("TweenService")
local screen=script.Parent
local root=screen:WaitForChild("Achievement_Reference_Test")
local byId={}
for _,n in ipairs(root:GetDescendants())do local id=n:GetAttribute("FigmaNodeId");if id then byId[id]=n end end
local scroll=assert(byId["6:26"],"Achievement scroll missing")
local toast=root:WaitForChild("PrototypeToast")
local toastText=toast:FindFirstChildWhichIsA("TextLabel",true)
local connections={};local scrollTween=nil;local noticeVersion=0
local claimIds={"6:31","6:40"}
local categoryIds={"6:72","6:75","6:78","6:81","6:84","6:87"}
local function connect(signal,fn)connections[#connections+1]=signal:Connect(fn)end
local function stopScroll()if scrollTween then scrollTween:Cancel();scrollTween=nil end end
local function notice(value)
 noticeVersion+=1;local version=noticeVersion;toast.Visible=true;if toastText then toastText.Text=value end
 task.delay(2.5,function()if noticeVersion==version and toast.Parent then toast.Visible=false end end)
end
local function updateType()
 local k=root.AbsoluteSize.Y/1080
 for _,id in ipairs(claimIds)do local button=byId[id];if button:GetAttribute("FTB_Claimed")then button.TextSize=math.max(10,26*k)end end
end
local function claim(id)
 local button=byId[id];if not button or not table.find(claimIds,id) or button:GetAttribute("FTB_Claimed")then return end
 button:SetAttribute("FTB_Claimed",true)
 for _,child in ipairs(button:GetChildren())do if child:IsA("ImageLabel")then child.Visible=false end end
 button.BackgroundColor3=Color3.fromRGB(109,123,101);button.BackgroundTransparency=0
 local corner=Instance.new("UICorner");corner.Name="DemoClaimCorner";corner.CornerRadius=UDim.new(1,0);corner.Parent=button
 button.Text="Claimed";button.TextColor3=Color3.fromRGB(250,242,223);button.FontFace=Font.new("rbxasset://fonts/families/Merriweather.json",Enum.FontWeight.Bold)
 updateType();notice("Prototype only · no currency granted")
end
local function scrollNext()
 stopScroll();local maximum=math.max(0,scroll.AbsoluteCanvasSize.Y-scroll.AbsoluteWindowSize.Y)
 local target=math.min(maximum,scroll.CanvasPosition.Y+scroll.AbsoluteWindowSize.Y*.75)
 local reduced=screen:GetAttribute("FTB_ReducedMotion")==true or game:GetService("GuiService").ReducedMotionEnabled
 if reduced then scroll.CanvasPosition=Vector2.new(0,target);return end
 scrollTween=TweenService:Create(scroll,TweenInfo.new(.25,Enum.EasingStyle.Quad,Enum.EasingDirection.Out),{CanvasPosition=Vector2.new(0,target)});scrollTween:Play()
end
local function reset()
 stopScroll();scroll.CanvasPosition=Vector2.zero;noticeVersion+=1;toast.Visible=false
 for _,id in ipairs(claimIds)do local b=byId[id];b:SetAttribute("FTB_Claimed",nil);b.Text="";b.BackgroundTransparency=1;local corner=b:FindFirstChild("DemoClaimCorner");if corner then corner:Destroy()end;for _,child in ipairs(b:GetChildren())do if child:IsA("ImageLabel")then child.Visible=true end end end
 for _,id in ipairs(categoryIds)do local b=byId[id];local mark=b:FindFirstChild("DemoSelected");if mark then mark:Destroy()end end
end
local function category(id)
 if not table.find(categoryIds,id)then return end
 for _,key in ipairs(categoryIds)do local b=byId[key];local mark=b:FindFirstChild("DemoSelected");if mark then mark:Destroy()end;if key==id then local stroke=Instance.new("UIStroke");stroke.Name="DemoSelected";stroke.Color=Color3.fromRGB(235,205,143);stroke.Thickness=2;stroke.ApplyStrokeMode=Enum.ApplyStrokeMode.Border;stroke.Parent=b end end
 screen:SetAttribute("FTB_SelectedCategory",id);notice("Category selection preview · "..byId[id].Name)
end
for _,id in ipairs(claimIds)do connect(byId[id].Activated,function()claim(id)end)end
for _,id in ipairs(categoryIds)do connect(byId[id].Activated,function()category(id)end)end
connect(byId["6:93"].Activated,scrollNext);connect(byId["6:90"].Activated,reset)
connect(root:GetPropertyChangedSignal("AbsoluteSize"),updateType)
connect(scroll.InputBegan,function(input)if input.UserInputType==Enum.UserInputType.Touch or input.UserInputType==Enum.UserInputType.MouseButton1 then stopScroll()end end)
connect(scroll.InputChanged,function(input)if input.UserInputType==Enum.UserInputType.MouseWheel then stopScroll()end end)
local control=Instance.new("BindableEvent");control.Name="FTB_AchievementDemo";control.Parent=screen
connect(control.Event,function(action,id)if action=="Claim"then claim(id)elseif action=="ScrollNext"then scrollNext()elseif action=="Reset"then reset()elseif action=="SelectCategory"then category(id)end end)
connect(script.Destroying,function()noticeVersion+=1;stopScroll();for _,connection in ipairs(connections)do connection:Disconnect()end;control:Destroy()end)
screen:SetAttribute("FTB_DemoPresentationOnly",true)
