-- Local presentation fixture. No economy, remotes or persistence.
local TweenService=game:GetService("TweenService")
local screen=script.Parent
local root=screen:WaitForChild("Achievement_Native_Test")
local scroll=root:WaitForChild("AchievementList")
local sidebar=root:WaitForChild("CategoryList")
local toast=root:WaitForChild("PrototypeToast")
local toastText=toast:FindFirstChild("ToastText")
local connections={};local tween=nil;local noticeVersion=0;local buttons={};local categories={}
for _,n in ipairs(root:GetDescendants())do
 if n:IsA("GuiButton")then
  if n.Name:match("^Claim_%d+")then buttons[#buttons+1]=n elseif n.Name:match("^Category_%d+")then categories[#categories+1]=n end
 end
end
local function connect(signal,fn)connections[#connections+1]=signal:Connect(fn)end
local function stopScroll()if tween then tween:Cancel();tween=nil end end
local function notice(text)
 noticeVersion+=1;local version=noticeVersion;toast.Visible=true;toastText.Text=text
 task.delay(2.5,function()if noticeVersion==version and toast.Parent then toast.Visible=false end end)
end
local function claim(button)
 if not button or not table.find(buttons,button)or button:GetAttribute("FTB_Claimed")then return end
 button:SetAttribute("FTB_Claimed",true);button.BackgroundColor3=Color3.fromRGB(109,123,101)
 local text=button:FindFirstChild("ButtonLabel");if text then text.Text="Claimed"end
 notice("Prototype only · no currency granted")
end
local function updateThumb(list,thumb,top,height)
 local maximum=math.max(0,list.AbsoluteCanvasSize.Y-list.AbsoluteWindowSize.Y)
 local ratio=maximum>0 and math.clamp(list.CanvasPosition.Y/maximum,0,1)or 0
 local designHeight=root.AbsoluteSize.Y>0 and thumb.AbsoluteSize.Y/root.AbsoluteSize.Y*1080 or 0
 thumb.Position=UDim2.new(thumb.Position.X.Scale,thumb.Position.X.Offset,(top+ratio*height+thumb.AnchorPoint.Y*designHeight)/1080,0)
end
local function refreshThumbs()
 updateThumb(scroll,root:WaitForChild("Achievement scroll thumb"),351,328)
 updateThumb(sidebar,root:WaitForChild("Sidebar scroll thumb"),166,506)
end
local function scrollNext()
 stopScroll();local max=math.max(0,scroll.AbsoluteCanvasSize.Y-scroll.AbsoluteWindowSize.Y)
 local goal=Vector2.new(0,math.min(max,scroll.CanvasPosition.Y+scroll.AbsoluteWindowSize.Y*.75))
 if screen:GetAttribute("FTB_ReducedMotion")==true or game:GetService("GuiService").ReducedMotionEnabled then scroll.CanvasPosition=goal;return end
 tween=TweenService:Create(scroll,TweenInfo.new(.25,Enum.EasingStyle.Quad,Enum.EasingDirection.Out),{CanvasPosition=goal});tween:Play()
end
local function reset()
 stopScroll();scroll.CanvasPosition=Vector2.zero;sidebar.CanvasPosition=Vector2.zero;noticeVersion+=1;toast.Visible=false
 for _,b in ipairs(buttons)do b:SetAttribute("FTB_Claimed",nil);b.BackgroundColor3=Color3.fromRGB(182,86,70);local text=b:FindFirstChild("ButtonLabel");if text then text.Text="Claim"end end
 for _,b in ipairs(categories)do local stroke=b:FindFirstChild("DemoSelected");if stroke then stroke:Destroy()end end
end
for _,b in ipairs(buttons)do connect(b.Activated,function()claim(b)end)end
for _,b in ipairs(categories)do connect(b.Activated,function()
 for _,other in ipairs(categories)do local old=other:FindFirstChild("DemoSelected");if old then old:Destroy()end end
 local stroke=Instance.new("UIStroke");stroke.Name="DemoSelected";stroke.ApplyStrokeMode=Enum.ApplyStrokeMode.Border;stroke.Color=Color3.fromRGB(235,205,143);stroke.Thickness=2;stroke.Parent=b
 notice("Category selection preview · content stays in this demo")
end)end
connect(root:WaitForChild("Back").Activated,reset);connect(root:WaitForChild("ScrollNext").Activated,scrollNext)
connect(scroll:GetPropertyChangedSignal("CanvasPosition"),refreshThumbs);connect(sidebar:GetPropertyChangedSignal("CanvasPosition"),refreshThumbs)
connect(root:GetPropertyChangedSignal("AbsoluteSize"),refreshThumbs)
connect(scroll.InputBegan,function(input)if input.UserInputType==Enum.UserInputType.Touch or input.UserInputType==Enum.UserInputType.MouseButton1 then stopScroll()end end)
connect(scroll.InputChanged,function(input)if input.UserInputType==Enum.UserInputType.MouseWheel then stopScroll()end end)
local control=Instance.new("BindableEvent");control.Name="FTB_NativeAchievementDemo";control.Parent=screen
connect(control.Event,function(action,name)if action=="ScrollNext"then scrollNext()elseif action=="Reset"then reset()elseif action=="Claim"then for _,b in ipairs(buttons)do if b.Name==name then claim(b)end end end end)
connect(script.Destroying,function()noticeVersion+=1;stopScroll();for _,c in ipairs(connections)do c:Disconnect()end;control:Destroy()end)
screen:SetAttribute("FTB_DemoPresentationOnly",true);refreshThumbs()
