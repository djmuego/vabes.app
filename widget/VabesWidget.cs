using System;
using System.IO;
using System.Diagnostics;
using System.Collections.Generic;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Media.Animation;
using System.Windows.Threading;
using System.Runtime.InteropServices;
using Forms=System.Windows.Forms;

namespace VabesCompanion {
  public sealed class Preferences {
    public double Left=-1,Top=-1,Size=96;
    public bool Motion=true,AlwaysOnTop=true,Sound=true;
    public string Language="ru",Mode="auto",Behavior="balanced";
    public double Volume=0.5,Opacity=1;
    public int AttentionIdleSeconds=60,AttentionRepeatSeconds=300,AttentionMaxCalls=3;
    public int Version=3;
  }
  // One visual notice per incident. A brief clear poll does not re-arm it.
  internal sealed class OwlIncidentLatch {
    readonly Dictionary<string,DateTime?> clearSince=new Dictionary<string,DateTime?>();
    public HashSet<string> Update(HashSet<string> current,DateTime now,bool baseline){
      foreach(string key in new List<string>(clearSince.Keys)){
        if(current.Contains(key)){if(clearSince[key].HasValue&&(now-clearSince[key].Value).TotalSeconds>=30)clearSince.Remove(key);else clearSince[key]=null;}
        else if(!clearSince[key].HasValue)clearSince[key]=now;
        else if((now-clearSince[key].Value).TotalSeconds>=30)clearSince.Remove(key);
      }
      var fresh=new HashSet<string>();foreach(string key in current)if(!clearSince.ContainsKey(key)){clearSince[key]=null;if(!baseline)fresh.Add(key);}return fresh;
    }
  }
  internal sealed class OwlNoticeSnapshot {
    public int Decisions,Warnings;
    public string Question="",Critical="";
    public readonly HashSet<string> DecisionsKeys=new HashSet<string>();
    public readonly Dictionary<string,string> Important=new Dictionary<string,string>(),Passive=new Dictionary<string,string>();
  }
  internal static class OwlNoticePolicy {
    static string Text(Dictionary<string,object> item,string key){object value;return item!=null&&item.TryGetValue(key,out value)&&value!=null?Convert.ToString(value):"";}
    static int Int(Dictionary<string,object> item,string key){int value;return int.TryParse(Text(item,key),out value)?value:0;}
    static bool Flag(Dictionary<string,object> item,string key){object value;return item!=null&&item.TryGetValue(key,out value)&&value is bool&&(bool)value;}
    static IEnumerable<Dictionary<string,object>> Rows(Dictionary<string,object> data,string key){object value;if(data!=null&&data.TryGetValue(key,out value)&&value is System.Collections.IEnumerable)foreach(object row in (System.Collections.IEnumerable)value){var item=row as Dictionary<string,object>;if(item!=null)yield return item;}}
    static string Normal(string text){return System.Text.RegularExpressions.Regex.Replace((text??"").ToLowerInvariant(),@"\d+(?:[.,]\d+)?","#");}
    static bool Match(string text,string pattern){return System.Text.RegularExpressions.Regex.IsMatch(text??"",pattern,System.Text.RegularExpressions.RegexOptions.IgnoreCase);}
    static bool Protected(Dictionary<string,object> lane){return lane!=null&&(Match(Text(lane,"power"),@"^(off|stopping|hold)$")||Match(Text(lane,"state"),@"^(hold|cap)$")||Flag(lane,"pendingRestart"));}
    static string Resource(string text){
      if(Match(text,@"\bram\b|memory|памят"))return "ram";
      if(Match(text,@"\bcpu\b|процессор"))return "cpu";
      if(Match(text,@"\bdisk\b|диск"))return "disk";
      if(Match(text,@"slots?|слот|машина занята|machine busy|тяж[её]л.{0,30}(жд|wait)|heavy.{0,30}wait"))return "slot";
      if(Match(text,@"resources?|ресурс|квот|quota|rate.?limit|дневной лимит|cap reached"))return "resource";
      return null;
    }
    static string Cause(Dictionary<string,object> item,Dictionary<string,object> lane){
      string action=Text(item,"action");if(action=="dedupe"||Int(lane,"dup")>1)return "duplicate";
      if(Text(lane,"state")=="stuck"||action=="restart")return "stuck";
      if(Text(lane,"power")=="down"||action=="start")return "down";
      return "log:"+Normal(Text(item,"text"));
    }
    public static OwlNoticeSnapshot Classify(Dictionary<string,object> payload){
      var result=new OwlNoticeSnapshot();var lanes=new Dictionary<int,Dictionary<string,object>>();var redLanes=new HashSet<int>();
      foreach(var lane in Rows(payload,"lanes")){int n=Int(lane,"n");if(n>0)lanes[n]=lane;}
      foreach(var decision in Rows(payload,"decisions")){
        object answer;bool answered=decision.TryGetValue("answered",out answer)&&answer!=null&&(!(answer is bool)||(bool)answer);if(answered)continue;
        result.Decisions++;string text=Text(decision,"what");if(result.Question=="")result.Question=text;
        result.DecisionsKeys.Add("decision:"+Text(decision,"key")+":"+(Text(decision,"id")!=""?Text(decision,"id"):Normal(text))+":"+Text(decision,"since"));
      }
      foreach(var item in Rows(payload,"attention")){
        int n=Int(item,"n");Dictionary<string,object> lane;lanes.TryGetValue(n,out lane);string level=Text(item,"level"),text=Text(item,"text"),entity=n>0?"lane:"+n:"machine",resource=Resource(text);
        if(level=="red"&&n>0)redLanes.Add(n);
        bool duplicate=Text(item,"action")=="dedupe"||Int(lane,"dup")>1;
        if(Protected(lane)){result.Passive[entity+":protected"]=text;continue;}
        if(level=="red"&&duplicate){result.Important[entity+":duplicate"]=text;continue;}
        bool passiveWait=Match(text,@"жд[её]т|ожида|waiting|\bwait\b|нет задач|пауза|\bidle\b|\bpause\b");
        bool resourceWait=resource!=null&&(passiveWait||resource=="slot");
        bool definiteFailure=lane!=null&&(Text(lane,"power")=="down"||Text(item,"action")=="restart"||Text(lane,"state")=="stuck"&&Flag(lane,"inIteration"));
        if(level=="red"&&definiteFailure&&!resourceWait){result.Important[entity+":"+Cause(item,lane)]=text;continue;}
        if(resource!=null){result.Passive[entity+":"+resource]=text;continue;}
        if(level=="red"&&!passiveWait){result.Important[entity+":"+Cause(item,lane)]=text;continue;}
        if(passiveWait||level=="gray"||lane==null){result.Passive[entity+":waiting"]=text;continue;}
        if(level=="orange"||level=="yellow"||level=="amber")result.Warnings++;
      }
      foreach(var pair in lanes){var lane=pair.Value;if(Protected(lane))continue;string cause=Int(lane,"dup")>1?"duplicate":!redLanes.Contains(pair.Key)&&Text(lane,"state")=="stuck"?"stuck":!redLanes.Contains(pair.Key)&&Text(lane,"power")=="down"?"down":null;if(cause!=null)result.Important["lane:"+pair.Key+":"+cause]=Text(lane,"note");}
      foreach(string text in result.Important.Values)if(result.Critical=="")result.Critical=text;return result;
    }
    public static void SelfTest(){
      var json=new JavaScriptSerializer();Func<string,OwlNoticeSnapshot> classify=text=>Classify(json.Deserialize<Dictionary<string,object>>(text));
      var resource=classify("{\"lanes\":[],\"summary\":{\"stuck\":9,\"warn\":9},\"attention\":[{\"level\":\"red\",\"n\":null,\"who\":\"Компьютер\",\"text\":\"память: свободно 3.2 ГБ — тяжёлые задачи ждут\",\"action\":null}]}");
      var oscillated=classify("{\"lanes\":[],\"attention\":[{\"level\":\"red\",\"n\":null,\"text\":\"память: свободно 2.8 ГБ — тяжёлые задачи ждут\"}]}");
      if(resource.Important.Count!=0||resource.Warnings!=0||!resource.Passive.ContainsKey("machine:ram")||!new HashSet<string>(resource.Passive.Keys).SetEquals(oscillated.Passive.Keys))throw new Exception("Resource warnings must stay passive and stable");
      foreach(string power in new[]{"off","stopping","hold"}){var state=classify("{\"lanes\":[{\"n\":1,\"power\":\""+power+"\",\"state\":\"stuck\"}],\"attention\":[{\"level\":\"red\",\"n\":1,\"text\":\"завис: 75 минут\",\"action\":\"restart\"}]}");if(state.Important.Count!=0)throw new Exception("Intentional stop must not alarm");}
      foreach(string extra in new[]{"\"state\":\"cap\"","\"pendingRestart\":true"}){var state=classify("{\"lanes\":[{\"n\":1,\"power\":\"on\","+extra+"}],\"attention\":[{\"level\":\"red\",\"n\":1,\"text\":\"stuck\",\"action\":\"restart\"}]}");if(state.Important.Count!=0)throw new Exception("Expected cap or restart must not alarm");}
      foreach(string lane in new[]{"{\"n\":1,\"state\":\"stopped\",\"power\":\"down\"}","{\"n\":1,\"state\":\"stuck\",\"power\":\"on\",\"inIteration\":true}","{\"n\":1,\"state\":\"idle\",\"power\":\"on\",\"dup\":2}"})if(classify("{\"lanes\":["+lane+"],\"attention\":[]}").Important.Count!=1)throw new Exception("Unexpected lane failure must remain important");
      var duplicates=classify("{\"lanes\":[{\"n\":1,\"state\":\"idle\",\"power\":\"on\",\"dup\":3}],\"attention\":[{\"level\":\"red\",\"n\":1,\"text\":\"лишние копии жгут лимит\",\"action\":\"dedupe\"}]}");if(duplicates.Important.Count!=1||!duplicates.Important.ContainsKey("lane:1:duplicate"))throw new Exception("Duplicates outrank incidental limit wording");
      var resourceLane=classify("{\"lanes\":[{\"n\":1,\"state\":\"stuck\",\"power\":\"on\"}],\"attention\":[{\"level\":\"red\",\"n\":1,\"text\":\"машина занята — ждёт слот\",\"action\":null}]}");if(resourceLane.Important.Count!=0)throw new Exception("Resource waits must not re-enter through lane summary");
      var memoryCrash=classify("{\"lanes\":[{\"n\":1,\"state\":\"stopped\",\"power\":\"down\"}],\"attention\":[{\"level\":\"red\",\"n\":1,\"text\":\"agent terminated: out of memory\",\"action\":\"start\"}]}");if(!memoryCrash.Important.ContainsKey("lane:1:down"))throw new Exception("Actual OOM crashes must outrank resource wording");
      var owner=classify("{\"decisions\":[{\"id\":\"MONEY-1\",\"key\":\"one\",\"what\":\"Approve budget\",\"answered\":null},{\"id\":\"done\",\"answered\":{\"text\":\"yes\"}}],\"attention\":[{\"level\":\"red\",\"text\":\"RAM low\"}]}");if(owner.Decisions!=1||owner.DecisionsKeys.Count!=1)throw new Exception("Owner decisions remain important during RAM pressure");
      var sameIds=classify("{\"decisions\":[{\"id\":\"GO-1\",\"key\":\"one\",\"since\":\"2026-11-01\"},{\"id\":\"GO-1\",\"key\":\"two\",\"since\":\"2026-11-01\"}]}");if(sameIds.DecisionsKeys.Count!=2)throw new Exception("Decision identity must include project");
      if(classify("{\"attention\":[{\"level\":\"red\",\"n\":null,\"text\":\"Unexpected service failure\",\"action\":null}]}").Important.Count!=1)throw new Exception("Unknown red incidents must not be silenced");
      var latch=new OwlIncidentLatch();var incident=new HashSet<string>{"machine:ram"};var empty=new HashSet<string>();var time=new DateTime(2026,11,1,0,0,0,DateTimeKind.Utc);
      if(latch.Update(incident,time,true).Count!=0||latch.Update(incident,time.AddSeconds(5),false).Count!=0||latch.Update(empty,time.AddSeconds(10),false).Count!=0||latch.Update(incident,time.AddSeconds(20),false).Count!=0)throw new Exception("Baseline or brief clear must not notify");
      latch.Update(empty,time.AddSeconds(25),false);if(latch.Update(incident,time.AddSeconds(54),false).Count!=0)throw new Exception("Resource rearm needs full continuous clear");
      latch.Update(empty,time.AddSeconds(60),false);if(latch.Update(incident,time.AddSeconds(91),false).Count!=1||latch.Update(incident,time.AddSeconds(96),false).Count!=0)throw new Exception("Resource should rearm once after sustained clear");
      var questions=new OwlIncidentLatch();questions.Update(owner.DecisionsKeys,time,true);if(questions.Update(owner.DecisionsKeys,time.AddSeconds(5),false).Count!=0||questions.Update(sameIds.DecisionsKeys,time.AddSeconds(10),false).Count!=2)throw new Exception("New owner decisions must rearm without replaying old ones");
    }
  }
  public sealed class OwlWindow:Window {
    readonly string root,stateFile;
    readonly Preferences prefs;
    readonly OwlAvatar owl;
    readonly DispatcherTimer polling=new DispatcherTimer(),docking=new DispatcherTimer(),speechTimer=new DispatcherTimer(),singleClickTimer=new DispatcherTimer();
    System.Windows.Controls.Primitives.Popup eventBubble;
    OwlBridge bridge;
    bool docked,placing,skipClickRelease;
    bool flightBusy,flightAnimating,closing;
    string flightSummary="";
    long flightAt;
    DateTime lastAttentionFlight=DateTime.UtcNow;
    bool attentionBored,attentionWaiting,attentionPairPlaying,lastDashboardVisible,importBusy;
    int attentionAttempts,attentionGeneration;
    long attentionCallAt;
    double previousInputIdle;
    readonly CustomOwlSounds customSounds;
    readonly CancellationTokenSource lifetime=new CancellationTokenSource();
    CancellationTokenSource flightOperation;
    readonly Forms.NotifyIcon tray=new Forms.NotifyIcon();
    readonly HttpClient http=new HttpClient();
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    bool pollingNow,dragging,testing,connected,hasSnapshot,diagnostics;
    Point down;
    int working,total,decisions,alerts,warnings,releases;
    string mood="offline",lastStatus="",notice="";
    readonly Dictionary<string,DateTime> lastSounds=new Dictionary<string,DateTime>();
    DateTime lastPreview=DateTime.MinValue,soundUntil=DateTime.MinValue;
    int soundPriority;
    DateTime demoUntil=DateTime.MinValue,happyUntil=DateTime.MinValue;
    System.Media.SoundPlayer player;
    MemoryStream soundBuffer;

    readonly OwlIncidentLatch importantIncidents=new OwlIncidentLatch(),passiveIncidents=new OwlIncidentLatch();
    [StructLayout(LayoutKind.Sequential)]struct LASTINPUTINFO {public uint cbSize,dwTime;}
    [DllImport("user32.dll")]static extern bool GetLastInputInfo(ref LASTINPUTINFO info);
    [DllImport("user32.dll")]static extern bool SetWindowPos(IntPtr window,IntPtr after,int x,int y,int width,int height,uint flags);
    [DllImport("user32.dll",EntryPoint="GetWindowLongW")]static extern int GetWindowLong(IntPtr window,int index);
    public OwlWindow(bool test,bool diagnose) {
      testing=test;diagnostics=diagnose;root=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,".."));stateFile=Path.Combine(root,".tmp","owl-widget-state.json");
      customSounds=new CustomOwlSounds(Path.Combine(root,".tmp","owl-custom-sounds"),Path.Combine(root,"widget","sounds"));
      try{var raw=File.ReadAllText(stateFile);prefs=json.Deserialize<Preferences>(raw);if(!raw.Contains("\"Version\"")){prefs.Size=96;prefs.Version=2;}}catch{prefs=new Preferences();}
      if(prefs==null)prefs=new Preferences();prefs.Size=Math.Max(64,Math.Min(160,prefs.Size));prefs.Volume=Math.Max(0,Math.Min(1,prefs.Volume));prefs.Opacity=ClampOpacity(prefs.Opacity);prefs.AlwaysOnTop=true;prefs.AttentionMaxCalls=Math.Max(0,Math.Min(10,prefs.AttentionMaxCalls));prefs.AttentionIdleSeconds=Math.Max(30,Math.Min(600,prefs.AttentionIdleSeconds));if(prefs.AttentionRepeatSeconds!=0)prefs.AttentionRepeatSeconds=Math.Max(60,Math.Min(3600,prefs.AttentionRepeatSeconds));if(prefs.Mode!="auto"&&prefs.Mode!="desktop"&&prefs.Mode!="hidden")prefs.Mode="auto";if(prefs.Behavior!="calm"&&prefs.Behavior!="balanced"&&prefs.Behavior!="active")prefs.Behavior="balanced";prefs.Version=3;
      Title="Vabes — Owl companion";Width=Height=prefs.Size;WindowStyle=WindowStyle.None;ResizeMode=ResizeMode.NoResize;AllowsTransparency=true;Background=Brushes.Transparent;ShowInTaskbar=diagnostics;ShowActivated=false;Topmost=true;Opacity=prefs.Opacity;UseLayoutRounding=false;
      string iconPath=Path.Combine(root,"widget","VabesWidget.ico");if(File.Exists(iconPath))try{Icon=BitmapFrame.Create(new Uri(iconPath));}catch{}
      owl=new OwlAvatar(Path.Combine(root,"widget","owl-avatar.svg")){Width=prefs.Size,Height=prefs.Size,Motion=EffectiveMotion,EventOnly=false,Cursor=Cursors.Hand};Content=owl;
      SizeChanged+=delegate{owl.Width=ActualWidth;owl.Height=ActualHeight;};
      speechTimer.Interval=TimeSpan.FromSeconds(6.5);speechTimer.Tick+=delegate{CloseEventBubble();};
      singleClickTimer.Interval=TimeSpan.FromMilliseconds(Forms.SystemInformation.DoubleClickTime+30);singleClickTimer.Tick+=delegate{singleClickTimer.Stop();if(IsVisible&&!dragging)ShowStatus();};
      IsVisibleChanged+=delegate{if(IsVisible)EnsurePresentation();else{singleClickTimer.Stop();CloseEventBubble();}};
      owl.MouseLeftButtonDown+=delegate(object sender,MouseButtonEventArgs e){
        singleClickTimer.Stop();
        if(e.ClickCount==2){skipClickRelease=true;dragging=false;owl.ReleaseMouseCapture();CloseEventBubble();DashboardWindow.Toggle();e.Handled=true;return;}
        skipClickRelease=false;AcknowledgeAttention();down=e.GetPosition(this);dragging=false;owl.CaptureMouse();
      };
      owl.MouseMove+=delegate(object sender,MouseEventArgs e){if(e.LeftButton!=MouseButtonState.Pressed||!owl.IsMouseCaptured)return;var p=e.GetPosition(this);if(!dragging&&Math.Abs(p.X-down.X)+Math.Abs(p.Y-down.Y)<5)return;if(!dragging){singleClickTimer.Stop();CloseEventBubble();}dragging=true;Left+=p.X-down.X;Top+=p.Y-down.Y;};
      owl.MouseLeftButtonUp+=delegate{owl.ReleaseMouseCapture();if(skipClickRelease){skipClickRelease=false;return;}if(!dragging)singleClickTimer.Start();dragging=false;Save();};
      owl.MouseRightButtonUp+=delegate{singleClickTimer.Stop();AcknowledgeAttention();CloseEventBubble();Menu().Show(Forms.Cursor.Position);};
      KeyDown+=delegate(object sender,KeyEventArgs e){if(e.Key==Key.Escape)HideOwl();if(e.Key==Key.Space){e.Handled=true;owl.Wave();}if(e.Key==Key.Enter)OpenDashboard();};LocationChanged+=delegate{if(IsLoaded&&!placing)Save();};
      Loaded+=async delegate{Place();if(testing){SelfTest();Close();return;}BuildTray();bridge=new OwlBridge(BridgeStatus,delegate{Dispatcher.BeginInvoke(new Action(UpdateDocking));},ApplySettings,delegate{Dispatcher.Invoke(new Action(DashboardWindow.Toggle));},delegate{Dispatcher.BeginInvoke(new Action(StartFlight));},delegate(string operation,string kind){Dispatcher.BeginInvoke(new Action(delegate{SoundAction(operation,kind);}));},delegate{Dispatcher.BeginInvoke(new Action(AcknowledgeAttention));});bridge.Start();docking.Interval=TimeSpan.FromSeconds(1);docking.Tick+=delegate{UpdateDocking();UpdateRestingMood();CheckAttentionReminder();};docking.Start();UpdateDocking();polling.Interval=TimeSpan.FromSeconds(5);polling.Tick+=async delegate{await Poll();};polling.Start();await Poll();};
      Closing+=delegate{closing=true;lifetime.Cancel();};
      Closed+=delegate{polling.Stop();docking.Stop();singleClickTimer.Stop();CloseEventBubble();if(bridge!=null)bridge.Dispose();tray.Visible=false;tray.Dispose();http.Dispose();if(player!=null){player.Stop();player.Dispose();}if(soundBuffer!=null)soundBuffer.Dispose();Save();};http.Timeout=TimeSpan.FromSeconds(3);
    }
    string T(string ru,string en){return prefs.Language=="en"?en:ru;}
    bool EffectiveMotion {get{return prefs.Motion&&prefs.Behavior!="calm";}}
    static double ClampOpacity(double value){return double.IsNaN(value)||double.IsInfinity(value)?1:Math.Max(0.45,Math.Min(1,value));}
    // Topmost changes Z order without activating the window. Hiding and docking
    // remain separate: this helper never reveals a manually hidden companion.
    void EnsurePresentation(){prefs.AlwaysOnTop=true;Topmost=true;prefs.Opacity=ClampOpacity(prefs.Opacity);Opacity=prefs.Opacity;if(IsVisible&&!closing){var handle=new System.Windows.Interop.WindowInteropHelper(this).Handle;if(handle!=IntPtr.Zero)SetWindowPos(handle,new IntPtr(-1),0,0,0,0,0x0001|0x0002|0x0010|0x0200);}}
    bool NativeTopmost {get{var handle=new System.Windows.Interop.WindowInteropHelper(this).Handle;return handle!=IntPtr.Zero&&(GetWindowLong(handle,-20)&8)!=0;}}
    static double InputIdleSeconds(){var info=new LASTINPUTINFO{cbSize=(uint)Marshal.SizeOf(typeof(LASTINPUTINFO))};if(!GetLastInputInfo(ref info))return 0;return unchecked((uint)Environment.TickCount-info.dwTime)/1000.0;}
    void Place(){var a=SystemParameters.WorkArea;double x=prefs.Left,y=prefs.Top;Left=x<0?a.Right-Width-24:Math.Max(SystemParameters.VirtualScreenLeft,Math.Min(x,SystemParameters.VirtualScreenLeft+SystemParameters.VirtualScreenWidth-Width));Top=y<0?a.Bottom-Height-20:Math.Max(SystemParameters.VirtualScreenTop,Math.Min(y,SystemParameters.VirtualScreenTop+SystemParameters.VirtualScreenHeight-Height));}
    void Save(){if(testing)return;try{prefs.AlwaysOnTop=true;prefs.Left=Left;prefs.Top=Top;Directory.CreateDirectory(Path.GetDirectoryName(stateFile));File.WriteAllText(stateFile,json.Serialize(prefs));}catch{}}
    public void Reveal(){prefs.Mode="desktop";docked=false;AcknowledgeAttention();EnsurePresentation();Show();owl.Wave();Save();}
    void HideOwl(){prefs.Mode="hidden";docked=false;AcknowledgeAttention();if(flightOperation!=null)flightOperation.Cancel();CloseEventBubble();Hide();if(player!=null)player.Stop();Save();}
    object BridgeStatus(){return Dispatcher.Invoke(new Func<object>(delegate{return new{ok=true,app="VabesOwl",version=3,mode=prefs.Mode,docked=docked,sound=prefs.Sound&&prefs.Mode!="hidden",volume=prefs.Volume,opacity=Opacity,topmost=Topmost,nativeTopmost=NativeTopmost,behavior=prefs.Behavior,motion=prefs.Motion,attentionIdleSeconds=prefs.AttentionIdleSeconds,attentionRepeatSeconds=prefs.AttentionRepeatSeconds,attentionBored=attentionBored,attentionWaiting=attentionWaiting,attentionAttempts=attentionAttempts,attentionMaxCalls=prefs.AttentionMaxCalls,attentionCallAt=attentionCallAt,customSounds=customSounds.Flags(),flightBusy=flightBusy,flightFlying=flightAnimating,flightSummary=flightSummary,flightAt=flightAt};}));}
    void ApplySettings(bool? sound,double? volume,string behavior,double? opacity,int? idleSeconds,int? repeatSeconds,bool? motion,int? maxCalls){Dispatcher.Invoke(new Action(delegate{if(sound.HasValue)prefs.Sound=sound.Value;if(volume.HasValue)prefs.Volume=volume.Value;if(behavior=="calm"||behavior=="balanced"||behavior=="active")prefs.Behavior=behavior;if(opacity.HasValue)prefs.Opacity=ClampOpacity(opacity.Value);if(idleSeconds.HasValue)prefs.AttentionIdleSeconds=idleSeconds.Value;if(repeatSeconds.HasValue)prefs.AttentionRepeatSeconds=repeatSeconds.Value;if(motion.HasValue)prefs.Motion=motion.Value;if(maxCalls.HasValue)prefs.AttentionMaxCalls=maxCalls.Value;EnsurePresentation();owl.Motion=EffectiveMotion;if((!prefs.Sound||prefs.Volume<=0)&&player!=null)player.Stop();Save();}));}
    void UpdateDocking(){
      if(testing)return;
      double idle=InputIdleSeconds();if((attentionBored||attentionWaiting)&&bridge!=null&&bridge.DashboardVisible&&previousInputIdle>=prefs.AttentionIdleSeconds&&idle<2)AcknowledgeAttention();previousInputIdle=idle;
      EnsurePresentation();if(flightAnimating)return;
      bool shouldDock=prefs.Mode=="auto"&&bridge!=null&&bridge.DashboardVisible;
      if(shouldDock&&!lastDashboardVisible)AcknowledgeAttention();lastDashboardVisible=shouldDock;
      if(prefs.Mode=="hidden"){docked=false;if(IsVisible)Hide();return;}
      if(shouldDock){docked=true;if(eventBubble!=null)CloseEventBubble();if(IsVisible)Hide();return;}
      bool returning=docked;docked=false;
      if(!IsVisible){if(prefs.Mode=="auto")GlideToDesktop();else Show();}
      else if(returning&&prefs.Mode=="auto")GlideToDesktop();
      if(attentionWaiting&&eventBubble==null&&!flightAnimating)ShowEventBubble("waiting",notice,false);
    }
    void GlideToDesktop(){
      var area=SystemParameters.WorkArea;double x=area.Right-Width-32,y=area.Bottom-Height-28;
      placing=true;BeginAnimation(LeftProperty,null);BeginAnimation(TopProperty,null);Left=x;Top=y;EnsurePresentation();Show();
      if(EffectiveMotion&&SystemParameters.ClientAreaAnimation){
        owl.Wave();var ease=new CubicEase{EasingMode=EasingMode.EaseOut};
        var xa=new DoubleAnimation(x+20,x,TimeSpan.FromMilliseconds(420)){EasingFunction=ease,FillBehavior=FillBehavior.Stop};
        var ya=new DoubleAnimation(y-36,y,TimeSpan.FromMilliseconds(420)){EasingFunction=ease,FillBehavior=FillBehavior.Stop};
        ya.Completed+=delegate{placing=false;Save();};BeginAnimation(LeftProperty,xa);BeginAnimation(TopProperty,ya);
      }else{placing=false;Save();}
    }
    void OpenDashboard(){DashboardWindow.Open();}
    // This route is reachable only from an explicit local button or bridge action.
    // The animation is independent of recovery; reviewed commands use FlightAssist.
    public async void StartFlight(){
      if(flightBusy||flightAnimating||closing)return;
      flightBusy=true;flightSummary="";
      using(var operation=CancellationTokenSource.CreateLinkedTokenSource(lifetime.Token))using(var assist=new FlightAssist()){
        flightOperation=operation;
        try{
          CloseEventBubble();await FlyOnce(operation.Token);
          var review=await assist.InspectAsync(operation.Token);operation.Token.ThrowIfCancellationRequested();
          if(review.Candidates.Count==0){
            CompleteFlight(review.ResourceBlock!=null?T("Ресурсы ограничены. Перезапуски не выполнялись.","Resources are constrained. No restart was requested."):T("Безопасных кандидатов нет. HOLD, лимиты и решения не менялись.","No safe candidates. HOLD, limits, and decisions were left untouched."));return;
          }
          var answer=MessageBox.Show(review.Message(prefs.Language=="en"),T("Vabes · ручная проверка циклов","Vabes · manual run check"),MessageBoxButton.YesNo,MessageBoxImage.Warning,MessageBoxResult.No);
          operation.Token.ThrowIfCancellationRequested();
          if(answer!=MessageBoxResult.Yes){CompleteFlight(T("Облёт завершён. Команды не отправлялись.","Flyby complete. No commands were sent."));return;}
          var result=await assist.ExecuteAsync(review,operation.Token);CompleteFlight(result.Summary(prefs.Language=="en"));
        }catch(OperationCanceledException){if(!closing)CompleteFlight(T("Проверка отменена. Новые команды не отправляются.","Check cancelled. No further commands will be sent."));}
        catch(Exception){if(!closing)CompleteFlight(T("Не удалось завершить проверку. Повторов нет; проверь табло.","The check could not finish. No retries; please check the dashboard."));}
        finally{flightOperation=null;flightBusy=false;if(!closing)UpdateDocking();}
      }
    }
    void CompleteFlight(string text){
      flightSummary=text;flightAt=(long)(DateTime.UtcNow-new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc)).TotalMilliseconds;
      if(!closing)ShowEventBubble("flight",text,false);
    }
    async Task FlyOnce(CancellationToken token,bool reminder=false){
      if(!EffectiveMotion||!SystemParameters.ClientAreaAnimation)return;
      double originalX=Left,originalY=Top,x=Left,y=Top;bool visible=IsVisible;var area=SystemParameters.WorkArea;
      double cx=area.Left+(area.Width-Width)/2,cy=area.Top+(area.Height-Height)/2,rx=Math.Max(0,(area.Width-Width)/2-24),ry=Math.Max(0,(area.Height-Height)/2-24);
      x=Math.Max(area.Left,Math.Min(x,area.Right-Width));y=Math.Max(area.Top,Math.Min(y,area.Bottom-Height));
      double angle=Math.Atan2(ry>0?(y-cy)/ry:0,rx>0?(x-cx)/rx:0);
      flightAnimating=true;placing=true;BeginAnimation(LeftProperty,null);BeginAnimation(TopProperty,null);EnsurePresentation();Show();owl.SetFlight(1);
      var watch=Stopwatch.StartNew();
      try{
        while(watch.Elapsed.TotalSeconds<4){token.ThrowIfCancellationRequested();if(!EffectiveMotion||!SystemParameters.ClientAreaAnimation||prefs.Mode=="hidden"||(reminder&&InputIdleSeconds()<prefs.AttentionIdleSeconds))break;double t=watch.Elapsed.TotalSeconds/4,a=angle+Math.PI*2*t,blend=Math.Sin(Math.PI*t);Left=Math.Max(area.Left,Math.Min(area.Right-Width,x*(1-blend)+(cx+Math.Cos(a)*rx)*blend));Top=Math.Max(area.Top,Math.Min(area.Bottom-Height,y*(1-blend)+(cy+Math.Sin(a)*ry)*blend));await Task.Delay(16,token);}
      }finally{
        flightAnimating=false;owl.SetFlight(0);owl.Acknowledge();placing=false;
        if(!closing){Left=originalX;Top=originalY;EnsurePresentation();if(!visible||prefs.Mode=="hidden")Hide();Save();UpdateDocking();}
      }
    }
    public void AcknowledgeAttention(){attentionGeneration++;attentionBored=false;attentionWaiting=false;attentionAttempts=0;owl.SetWaiting(false);if(attentionPairPlaying&&player!=null)player.Stop();attentionPairPlaying=false;CloseEventBubble();lastAttentionFlight=DateTime.UtcNow;if(hasSnapshot){mood=OwlState.Select(connected,working,decisions,alerts,warnings);owl.SetMood(mood);}owl.Acknowledge();}
    void UpdateRestingMood(){if(!hasSnapshot||!connected||attentionBored||flightAnimating)return;string baseMood=OwlState.Select(connected,working,decisions,alerts,warnings);string desired=baseMood=="calm"&&InputIdleSeconds()>=300?"resting":baseMood;if(mood=="resting"||desired=="resting")ApplyMood(desired,false);}
    void CheckAttentionReminder(){
      if(testing||closing||!hasSnapshot||!connected||prefs.Behavior!="active"||!EffectiveMotion||!SystemParameters.ClientAreaAnimation||prefs.Mode=="hidden"||flightBusy||flightAnimating||(decisions==0&&alerts==0)||InputIdleSeconds()<prefs.AttentionIdleSeconds)return;
      if(!ReminderDue(decisions>0||alerts>0,InputIdleSeconds(),prefs.AttentionIdleSeconds,attentionAttempts,prefs.AttentionRepeatSeconds,prefs.AttentionMaxCalls,(DateTime.UtcNow-lastAttentionFlight).TotalSeconds))return;
      attentionAttempts++;lastAttentionFlight=DateTime.UtcNow;
      StartAttentionFlight(notice);
    }
    static bool ReminderDue(bool pending,double idle,int threshold,int attempts,int repeat,int maxCalls,double elapsed){return pending&&idle>=threshold&&(maxCalls==0||attempts<maxCalls)&&(attempts==0||repeat!=0)&&elapsed>=(attempts==0?threshold:repeat);}
    // An inactivity reminder is visual/audio notification only. No repair client,
    // control request or confirmation dialog is reachable from this path.
    async void StartAttentionFlight(string detail){
      int generation=++attentionGeneration;CloseEventBubble();owl.SetWaiting(false);
      try{
        bool landed=await FlyAttention(lifetime.Token,generation);
        if(!landed){if(generation==attentionGeneration)attentionAttempts=Math.Max(0,attentionAttempts-1);return;}
        if(closing||generation!=attentionGeneration||!connected||decisions+alerts==0||prefs.Mode=="hidden")return;
        attentionWaiting=true;attentionBored=attentionAttempts>=3||(prefs.AttentionMaxCalls>0&&attentionAttempts>=prefs.AttentionMaxCalls);owl.SetMood(attentionBored?"bored":alerts>0?"alert":"attention");owl.Acknowledge();owl.SetWaiting(true);
        attentionCallAt=(long)(DateTime.UtcNow-new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc)).TotalMilliseconds;
        ShowEventBubble("waiting",detail,false);await PlayAttentionPair(generation);
      }catch(OperationCanceledException){}catch{if(!closing)UpdateDocking();}
    }
    static double Smooth(double value){value=Math.Max(0,Math.Min(1,value));return value*value*(3-2*value);}
    static Point Between(Point from,Point to,double value){double a=Smooth(value);return new Point(from.X+(to.X-from.X)*a,from.Y+(to.Y-from.Y)*a);}
    const double AttentionSeriesSeconds=24.9,AttentionLapSeconds=7.8;
    // Three full desktop laps. Each lap returns to a moving near-home hover;
    // only the final 1.5 seconds settle onto the exact original position.
    // The pure trajectory operates on window positions inside the work area.
    internal static Point AttentionPosition(double phase,Rect area,Size size,Point home){
      double left=area.Left,top=area.Top,right=Math.Max(left,area.Right-size.Width),bottom=Math.Max(top,area.Bottom-size.Height),cx=(left+right)/2,cy=(top+bottom)/2;
      double rx=Math.Max(0,(right-left)/2-24),ry=Math.Max(0,(bottom-top)/2-24);
      var hover=new Point(Math.Max(left,Math.Min(right,home.X)),Math.Max(top,Math.Min(bottom,home.Y-22)));
      double angle=Math.Atan2(ry>0?(hover.Y-cy)/ry:0,rx>0?(hover.X-cx)/rx:0);
      var main=new Point(cx+Math.Cos(angle)*rx,cy+Math.Sin(angle)*ry);Point p;
      phase=double.IsNaN(phase)||double.IsInfinity(phase)?0:Math.Max(0,Math.Min(1,phase));
      double seconds=phase*AttentionSeriesSeconds;
      if(seconds>=AttentionLapSeconds*3)p=Between(hover,home,(seconds-AttentionLapSeconds*3)/1.5);
      else{
        int lap=Math.Min(2,(int)(seconds/AttentionLapSeconds));double local=seconds-lap*AttentionLapSeconds;
        if(local<0.4)p=Between(lap==0?home:hover,main,local/0.4);
        else if(local<4.4){double a=angle+2*Math.PI*Smooth((local-0.4)/4);p=new Point(cx+Math.Cos(a)*rx,cy+Math.Sin(a)*ry);}
        else if(local<4.8)p=Between(main,hover,(local-4.4)/0.4);
        else{double u=(local-4.8)/3,envelope=Math.Pow(Math.Sin(Math.PI*u),2);p=new Point(hover.X+Math.Sin(u*4*Math.PI)*4*envelope,hover.Y+Math.Sin(u*8*Math.PI)*2.5*envelope);}
      }
      return new Point(Math.Max(left,Math.Min(right,p.X)),Math.Max(top,Math.Min(bottom,p.Y)));
    }
    static double AttentionFlightAmount(double phase){double seconds=Math.Max(0,Math.Min(1,phase))*AttentionSeriesSeconds;if(seconds>=AttentionLapSeconds*3)return 0.45*(1-Smooth((seconds-AttentionLapSeconds*3)/1.5));int lap=(int)(seconds/AttentionLapSeconds);double local=seconds-lap*AttentionLapSeconds;if(local<0.4)return lap==0?1:0.45+0.55*Smooth(local/0.4);if(local<4.4)return 1;if(local<4.8)return 1-0.55*Smooth((local-4.4)/0.4);double u=(local-4.8)/3;return 0.45+Math.Sin(u*4*Math.PI)*0.06*Math.Pow(Math.Sin(Math.PI*u),2);}
    async Task<bool> FlyAttention(CancellationToken token,int generation){
      if(!EffectiveMotion||!SystemParameters.ClientAreaAnimation)return false;
      var home=new Point(Left,Top);bool visible=IsVisible,landed=false;var area=SystemParameters.WorkArea;var size=new Size(Width,Height);
      flightAnimating=true;placing=true;BeginAnimation(LeftProperty,null);BeginAnimation(TopProperty,null);EnsurePresentation();Show();owl.SetFlight(1);var watch=Stopwatch.StartNew();
      try{
        while(watch.Elapsed.TotalSeconds<AttentionSeriesSeconds){token.ThrowIfCancellationRequested();if(generation!=attentionGeneration||!connected||decisions+alerts==0||!EffectiveMotion||!SystemParameters.ClientAreaAnimation||prefs.Mode=="hidden"||InputIdleSeconds()<prefs.AttentionIdleSeconds)return false;double phase=watch.Elapsed.TotalSeconds/AttentionSeriesSeconds;var point=AttentionPosition(phase,area,size,home);Left=point.X;Top=point.Y;owl.SetFlight(AttentionFlightAmount(phase));await Task.Delay(16,token);}
        landed=true;return true;
      }finally{
        flightAnimating=false;owl.SetFlight(0);owl.Acknowledge();placing=false;if(!closing){Left=home.X;Top=home.Y;EnsurePresentation();if(!visible||prefs.Mode=="hidden")Hide();Save();UpdateDocking();}if(!landed)owl.SetWaiting(attentionWaiting);
      }
    }
    static bool AttentionPairAllowed(bool waiting,bool online,bool pending,bool enabled,bool hidden,bool isClosing,int generation,int currentGeneration,int priority,double prioritySeconds){return waiting&&online&&pending&&enabled&&!hidden&&!isClosing&&generation==currentGeneration&&!(priority>2&&prioritySeconds>0);}
    bool AttentionPairAllowed(int generation){return AttentionPairAllowed(attentionWaiting,connected,decisions+alerts>0,prefs.Sound&&prefs.Volume>0,prefs.Mode=="hidden",closing,generation,attentionGeneration,soundPriority,(soundUntil-DateTime.UtcNow).TotalSeconds);}
    async Task PlayAttentionPair(int generation){
      for(int n=0;n<2;n++){if(!AttentionPairAllowed(generation))return;PlaySound("attention",false,true);if(n==0)await Task.Delay(1200,lifetime.Token);}
    }
    static void AttentionFlowSelfTest(){
      if(ReminderDue(false,999,60,0,300,3,999)||ReminderDue(true,59,60,0,300,3,999)||ReminderDue(true,999,60,3,300,3,999)||ReminderDue(true,999,60,1,0,0,999)||ReminderDue(true,999,60,1,300,0,299)||!ReminderDue(true,60,60,0,300,3,60)||!ReminderDue(true,999,60,30,300,0,300))throw new Exception("Attention reminder bounds failed");
      if(!AttentionPairAllowed(true,true,true,true,false,false,4,4,2,1)||AttentionPairAllowed(false,true,true,true,false,false,4,4,0,0)||AttentionPairAllowed(true,true,false,true,false,false,4,4,0,0)||AttentionPairAllowed(true,true,true,false,false,false,4,4,0,0)||AttentionPairAllowed(true,true,true,true,true,false,4,4,0,0)||AttentionPairAllowed(true,true,true,true,false,false,4,5,0,0)||AttentionPairAllowed(true,true,true,true,false,false,4,4,3,1)||!AttentionPairAllowed(true,true,true,true,false,false,4,4,3,-1))throw new Exception("Attention pair cancellation failed");
      foreach(var area in new[]{new Rect(0,0,1920,1040),new Rect(-1920,-100,1920,1040),new Rect(0,0,120,120)}){
        var size=new Size(96,96);var home=new Point(area.Right-size.Width-12,area.Bottom-size.Height-12);
        for(int n=0;n<=1000;n++){double phase=n/1000.0;var point=AttentionPosition(phase,area,size,home);double flap=AttentionFlightAmount(phase);if(double.IsNaN(point.X)||double.IsInfinity(point.X)||double.IsNaN(point.Y)||double.IsInfinity(point.Y)||point.X<area.Left||point.X>area.Right-size.Width||point.Y<area.Top||point.Y>area.Bottom-size.Height||double.IsNaN(flap)||flap<0||flap>1)throw new Exception("Attention trajectory bounds failed");}
        if((AttentionPosition(0,area,size,home)-home).Length>0.001||(AttentionPosition(1,area,size,home)-home).Length>0.001)throw new Exception("Attention landing failed");
        for(int lap=0;lap<3;lap++){
          foreach(double seconds in new[]{0.4,4.4,4.8,7.8}){double join=(lap*AttentionLapSeconds+seconds)/AttentionSeriesSeconds;if((AttentionPosition(join-0.000001,area,size,home)-AttentionPosition(join+0.000001,area,size,home)).Length>0.1)throw new Exception("Attention trajectory continuity failed");}
          if(area.Width>500){var hovering=AttentionPosition((lap*AttentionLapSeconds+5.5)/AttentionSeriesSeconds,area,size,home);var fidget=AttentionPosition((lap*AttentionLapSeconds+6.0)/AttentionSeriesSeconds,area,size,home);if((hovering-home).Length<10||(hovering-fidget).Length<0.1||AttentionFlightAmount((lap*AttentionLapSeconds+6)/AttentionSeriesSeconds)<=0)throw new Exception("Attention hover must not land or freeze");}
          if(lap>0&&(AttentionPosition((lap*AttentionLapSeconds+2.4)/AttentionSeriesSeconds,area,size,home)-AttentionPosition(2.4/AttentionSeriesSeconds,area,size,home)).Length>0.001)throw new Exception("Attention three-lap path failed");
        }
        if(AttentionFlightAmount(1)!=0||(AttentionPosition(0.9999,area,size,home)-home).Length>0.01)throw new Exception("Attention graceful landing failed");
      }
    }
    void SoundAction(string operation,string kind){
      if(kind!="event"&&kind!="attention"&&kind!="alert")return;
      if(operation=="preview"){PlaySound(kind,true);return;}
      if(operation=="reset"){customSounds.Reset(kind);if(player!=null)player.Stop();return;}
      if(operation!="import"||importBusy||closing)return;
      importBusy=true;
      try{
        using(var dialog=new Forms.OpenFileDialog{Title=T("Выбери короткий WAV для совы","Choose a short WAV for the owl"),Filter="WAV PCM16 (*.wav)|*.wav",CheckFileExists=true,Multiselect=false}){
          if(dialog.ShowDialog()!=Forms.DialogResult.OK||closing)return;
          customSounds.Import(kind,dialog.FileName);
        }
      }catch(Exception){if(!closing)MessageBox.Show(T("Нужен WAV PCM16, до 10 секунд и 2 МБ. Прежний звук сохранён.","Choose a PCM16 WAV up to 10 seconds and 2 MB. The previous sound was retained."),"Vabes",MessageBoxButton.OK,MessageBoxImage.Information);}
      finally{importBusy=false;}
    }
    static int Count(object items){int n=0;if(items is System.Collections.IEnumerable)foreach(var item in (System.Collections.IEnumerable)items)n++;return n;}
    static int Number(Dictionary<string,object> d,string key){return d.ContainsKey(key)?Convert.ToInt32(d[key]):0;}
    async Task Poll(){
      if(pollingNow)return;pollingNow=true;bool wasConnected=connected;string bubbleKind=null,bubbleDetail=null;
      try{var d=json.Deserialize<Dictionary<string,object>>(await http.GetStringAsync("http://127.0.0.1:7090/api/status"));var summary=(Dictionary<string,object>)d["summary"];working=Number(summary,"working");total=Count(d["lanes"]);
        var classified=OwlNoticePolicy.Classify(d);decisions=classified.Decisions;alerts=classified.Important.Count;warnings=classified.Warnings;var events=new HashSet<string>(classified.DecisionsKeys);foreach(string key in classified.Important.Keys)events.Add("alert:"+key);
        var fresh=importantIncidents.Update(events,DateTime.UtcNow,!hasSnapshot);var passiveFresh=passiveIncidents.Update(new HashSet<string>(classified.Passive.Keys),DateTime.UtcNow,!hasSnapshot);
        notice=classified.Critical!=""?classified.Critical:classified.Question;if(notice.Length>180)notice=notice.Substring(0,177)+"…";
        if(hasSnapshot&&fresh.Count>0)AcknowledgeAttention();
        if(hasSnapshot&&wasConnected&&fresh.Count>0&&!attentionBored){bubbleKind=alerts>0?"alert":"attention";bubbleDetail=alerts>0?classified.Critical:classified.Question;owl.CallAttention();Chirp(bubbleKind);}
        else if(hasSnapshot&&wasConnected&&passiveFresh.Count>0&&decisions+alerts==0&&!attentionWaiting){bubbleKind="passive";foreach(string key in passiveFresh){bubbleDetail=classified.Passive[key];break;}}
        int latest=Number(summary,"releasesToday");if(hasSnapshot&&connected&&latest>releases){happyUntil=DateTime.UtcNow.AddSeconds(4);if(alerts==0&&decisions==0){bubbleKind="event";Chirp("event");}}releases=latest;connected=true;if(decisions+alerts==0&&(attentionWaiting||attentionBored||attentionAttempts>0))AcknowledgeAttention();
      }catch{connected=false;if(attentionWaiting)AcknowledgeAttention();if(wasConnected&&hasSnapshot)owl.Glitch();}pollingNow=false;
      string next=OwlState.Select(connected,working,decisions,alerts,warnings);
      if(next=="calm"&&InputIdleSeconds()>=300)next="resting";
      if(DateTime.UtcNow<happyUntil&&(next=="working"||next=="calm"))next="happy";
      if(DateTime.UtcNow>=demoUntil)ApplyMood(next,true);
      lastStatus=connected?T("В работе: ","Working: ")+working+"/"+total+"\n"+T("Нужно решений: ","Decisions needed: ")+decisions+"\n"+T("Тревог: ","Critical alerts: ")+alerts:T("Связи с табло нет. Жду подключения.","Dashboard disconnected. Waiting for connection.");
      if(connected&&!string.IsNullOrEmpty(notice))lastStatus+="\n\n"+notice;
      if(connected&&bubbleKind!=null)ShowEventBubble(bubbleKind,bubbleDetail,false);
      owl.ToolTip=null;System.Windows.Automation.AutomationProperties.SetHelpText(owl,T("Клик — короткая подсказка. Двойной клик — открыть или свернуть табло. Правая кнопка — настройки.","Click for a brief update. Double-click to open or minimize the dashboard. Right-click for settings."));hasSnapshot=true;
      if(diagnostics)try{Directory.CreateDirectory(Path.Combine(root,".tmp"));File.WriteAllText(Path.Combine(root,".tmp","owl-widget-health.json"),json.Serialize(new{connected=connected,mood=mood,size=prefs.Size,width=owl.ActualWidth,height=owl.ActualHeight,frames=owl.RenderedFrames,visible=IsVisible,speech=eventBubble!=null&&eventBubble.IsOpen,docked=docked,mode=prefs.Mode,bridge=bridge!=null&&bridge.Running,at=DateTime.UtcNow.ToString("s")}));}catch{}
    }
    string MoodLabel(string s){switch(s){case "working":return T("Сосредоточен","Focused");case "happy":return T("Доволен","Happy");case "attention":return T("Нужен твой ответ","Your input is needed");case "alert":return T("Хозяин, нужна помощь!","Hey, I need your help!");case "thinking":return T("Проверим ситуацию","Let’s check this");case "resting":return T("Отдыхаю","Resting");case "bored":return T("Жду твоего внимания","Waiting for your attention");case "offline":return T("Жду связи","Waiting for connection");default:return T("Всё спокойно","All calm");}}
    void ApplyMood(string next,bool fromStatus){if(attentionBored&&next!="offline")next="bored";bool changed=next!=mood;mood=next;owl.SetMood(next);if(changed&&hasSnapshot)owl.Pulse();}
    void Chirp(string kind){PlaySound(kind,false);}
    void PlaySound(string kind,bool preview,bool notificationPair=false){
      if(kind!="alert"&&kind!="attention"&&kind!="event")return;
      int priority=kind=="alert"?3:kind=="attention"?2:1;
      var now=DateTime.UtcNow;
      if(preview){if(!prefs.Sound||prefs.Volume<=0||now-lastPreview<TimeSpan.FromMilliseconds(700))return;lastPreview=now;}
      else{
        if(!prefs.Sound||prefs.Volume<=0||prefs.Mode=="hidden"||flightAnimating)return;
        DateTime previous;int seconds=kind=="alert"?30:kind=="attention"?60:15;
        if(now<soundUntil&&priority<soundPriority)return;
        if(!notificationPair&&lastSounds.TryGetValue(kind,out previous)&&now-previous<TimeSpan.FromSeconds(seconds))return;
        lastSounds[kind]=now;
      }
      try{
        string path=customSounds.Resolve(kind);if(!File.Exists(path))return;
        byte[] wave=File.ReadAllBytes(path);if(wave.Length<44||System.Text.Encoding.ASCII.GetString(wave,0,4)!="RIFF")return;
        // The shared assets are PCM16. Scale a private copy, never system volume.
        double duration=0;int bytesPerSecond=BitConverter.ToInt32(wave,28);if(bytesPerSecond<=0)return;
        int offset=12;while(offset+8<=wave.Length){string chunk=System.Text.Encoding.ASCII.GetString(wave,offset,4);int length=BitConverter.ToInt32(wave,offset+4);if(length<0||offset+8L+length>wave.Length)return;if(chunk=="data"){
          int block=Math.Max(2,(int)BitConverter.ToInt16(wave,32));int limit=(int)(bytesPerSecond*0.8);limit-=limit%block;
          bool shortened=notificationPair&&length>limit;if(shortened){length=limit;Array.Resize(ref wave,offset+8+length);Array.Copy(BitConverter.GetBytes(length),0,wave,offset+4,4);Array.Copy(BitConverter.GetBytes(wave.Length-8),0,wave,4,4);}
          duration=(double)length/bytesPerSecond;double gain=prefs.Volume;int fade=shortened?Math.Min(length/2,Math.Max(block,(int)(bytesPerSecond*0.012))):0;
          for(int k=offset+8;k+1<offset+8+length;k+=2){short value=BitConverter.ToInt16(wave,k);double endFade=fade>0?Math.Min(1,(double)(offset+8+length-k)/fade):1;short scaled=(short)Math.Max(short.MinValue,Math.Min(short.MaxValue,value*gain*endFade));wave[k]=(byte)(scaled&255);wave[k+1]=(byte)((scaled>>8)&255);}break;
        }offset+=8+length+(length%2);}
        if(player!=null){player.Stop();player.Dispose();}if(soundBuffer!=null)soundBuffer.Dispose();soundBuffer=new MemoryStream(wave);player=new System.Media.SoundPlayer(soundBuffer);player.Play();attentionPairPlaying=notificationPair;soundPriority=priority;soundUntil=now.AddSeconds(Math.Max(0.2,Math.Min(10,duration)));
      }catch{}
    }
    void CloseEventBubble(){speechTimer.Stop();if(eventBubble!=null){eventBubble.IsOpen=false;eventBubble=null;}owl.Acknowledge();owl.SetWaiting(attentionWaiting);}
    FrameworkElement BuildEventBubble(string kind,string detail,bool preview){
      var ink=new SolidColorBrush(Color.FromRgb(47,43,36));var ivory=new SolidColorBrush(Color.FromRgb(247,242,232));var gold=new SolidColorBrush(Color.FromRgb(203,183,145));
      bool status=kind=="status";
      string heading=status?(connected?MoodLabel(mood):T("Пока нет связи","Waiting for connection")):kind=="passive"?T("Коротко о работе","A brief update"):kind=="waiting"?T("Жду твоего внимания","Waiting for your attention"):kind=="flight"?T("Облёт завершён","Flyby complete"):kind=="alert"?T("Нужна твоя помощь","Your help is needed"):kind=="attention"?T("Есть вопрос к тебе","A quick question for you"):T("Новый выпуск готов","A release is ready");
      if(kind=="event")detail=T("Результат уже в табло.","The result is in the dashboard.");
      if(string.IsNullOrWhiteSpace(detail))detail=status?(connected?T("Новых событий нет. Я рядом.","Nothing new. I’m here."):T("Табло не отвечает. Жду подключения.","Dashboard unavailable. Waiting to reconnect.")):kind=="alert"?T("Открой табло, чтобы проверить проблему.","Open the dashboard to check the issue."):T("Агент ждёт твоего ответа.","An agent is waiting for your answer.");
      detail=System.Text.RegularExpressions.Regex.Replace(detail,@"\s+"," ").Trim();if(detail.Length>90)detail=detail.Substring(0,87)+"…";
      var text=new StackPanel{Margin=new Thickness(12,10,12,10)};
      text.Children.Add(new TextBlock{Text=heading,Foreground=ink,FontSize=11.5,FontWeight=FontWeights.SemiBold,TextWrapping=TextWrapping.Wrap,MaxHeight=28,TextTrimming=TextTrimming.CharacterEllipsis});
      text.Children.Add(new TextBlock{Text=detail,Foreground=ink,FontSize=11,LineHeight=14,MaxHeight=42,TextTrimming=TextTrimming.CharacterEllipsis,TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,3,0,0)});
      if(status&&connected)text.Children.Add(new TextBlock{Text=T("Работают ","Working ")+working+"/"+total+T(" · Ответы "," · Replies ")+decisions+T(" · Тревоги "," · Alerts ")+alerts,Foreground=new SolidColorBrush(Color.FromRgb(121,105,78)),FontSize=9,Margin=new Thickness(0,5,0,0),TextTrimming=TextTrimming.CharacterEllipsis});
      if(status){
        var actions=new StackPanel{Orientation=Orientation.Horizontal,Margin=new Thickness(0,7,0,0)};
        var wave=new Button{Content=T("Помахать","Wave"),FontSize=10,Padding=new Thickness(7,3,7,3),Background=ivory,BorderBrush=gold,Cursor=Cursors.Hand,IsEnabled=EffectiveMotion};wave.Click+=delegate{CloseEventBubble();owl.Wave();};actions.Children.Add(wave);
        var fly=new Button{Content=T("Облёт","Flyby"),FontSize=10,Padding=new Thickness(7,3,7,3),Margin=new Thickness(6,0,0,0),Background=ivory,BorderBrush=gold,Cursor=Cursors.Hand,IsEnabled=!flightBusy&&!flightAnimating};fly.Click+=delegate{CloseEventBubble();StartFlight();};actions.Children.Add(fly);text.Children.Add(actions);
      }
      var panel=new StackPanel{Width=205,IsHitTestVisible=status,Focusable=false};
      System.Windows.Documents.TextElement.SetFontFamily(panel,new FontFamily("Segoe UI"));
      panel.Children.Add(new Border{Background=ivory,BorderBrush=gold,BorderThickness=new Thickness(1),CornerRadius=new CornerRadius(14),Child=text});
      panel.Children.Add(new System.Windows.Shapes.Polygon{Points=new PointCollection(new Point[]{new Point(0,0),new Point(14,0),new Point(8,8)}),Fill=ivory,Stroke=gold,StrokeThickness=1,Width=15,Height=9,Stretch=Stretch.Fill,HorizontalAlignment=HorizontalAlignment.Right,Margin=new Thickness(0,-1,Math.Max(12,prefs.Size/2-8),0)});
      return panel;
    }
    void ShowEventBubble(string kind,string detail,bool preview){
      if(!IsVisible||docked||prefs.Mode=="hidden"||flightAnimating)return;
      EnsurePresentation();
      CloseEventBubble();
      speechTimer.Interval=TimeSpan.FromSeconds(6.5);
      eventBubble=new System.Windows.Controls.Primitives.Popup{PlacementTarget=this,Placement=System.Windows.Controls.Primitives.PlacementMode.Top,HorizontalOffset=Width-205,AllowsTransparency=true,StaysOpen=true,Focusable=false,IsHitTestVisible=false,PopupAnimation=EffectiveMotion&&SystemParameters.ClientAreaAnimation?System.Windows.Controls.Primitives.PopupAnimation.Fade:System.Windows.Controls.Primitives.PopupAnimation.None,Child=BuildEventBubble(kind,detail,preview)};
      eventBubble.IsOpen=true;if(kind=="waiting"&&attentionWaiting){owl.SetWaiting(true);}else{if(kind!="passive")owl.CallAttention();speechTimer.Start();}
    }
    void ShowStatus(){
      if(!IsVisible||docked||prefs.Mode=="hidden")return;
      EnsurePresentation();
      CloseEventBubble();speechTimer.Interval=TimeSpan.FromSeconds(5);
      eventBubble=new System.Windows.Controls.Primitives.Popup{PlacementTarget=this,Placement=System.Windows.Controls.Primitives.PlacementMode.Top,HorizontalOffset=Width-205,AllowsTransparency=true,StaysOpen=true,Focusable=false,IsHitTestVisible=true,PopupAnimation=EffectiveMotion&&SystemParameters.ClientAreaAnimation?System.Windows.Controls.Primitives.PopupAnimation.Fade:System.Windows.Controls.Primitives.PopupAnimation.None,Child=BuildEventBubble("status",connected?notice:null,false)};
      eventBubble.IsOpen=true;speechTimer.Start();
    }
    Forms.ContextMenuStrip Menu(){
      var m=new Forms.ContextMenuStrip();m.Items.Add(T("Показать Vabes","Show Vabes"),null,delegate{Reveal();});m.Items.Add(T("Открыть табло","Open dashboard"),null,delegate{OpenDashboard();});var flyMenu=m.Items.Add(T("Облёт и проверка","Flyby and check"),null,delegate{StartFlight();});flyMenu.Enabled=!flightBusy;
      if(flightBusy)m.Items.Add(T("Отменить оставшуюся проверку","Cancel the remaining check"),null,delegate{if(flightOperation!=null)flightOperation.Cancel();});
      var sizes=new Forms.ToolStripMenuItem(T("Размер","Size"));foreach(int n in new int[]{64,80,96,120,160}){int v=n;var item=new Forms.ToolStripMenuItem(n+" px"){Checked=prefs.Size==n};item.Click+=delegate{prefs.Size=v;Width=Height=v;Place();Save();};sizes.DropDownItems.Add(item);}m.Items.Add(sizes);
      var motion=new Forms.ToolStripMenuItem(T("Живая анимация","Living animation")){Checked=prefs.Motion};motion.Click+=delegate{prefs.Motion=!prefs.Motion;owl.Motion=EffectiveMotion;Save();};m.Items.Add(motion);
      var behaviorMenu=new Forms.ToolStripMenuItem(T("Поведение совы","Owl behavior"));foreach(string value in new[]{"calm","balanced","active"}){string chosen=value;var item=new Forms.ToolStripMenuItem(value=="calm"?T("Спокойная","Calm"):value=="active"?T("Активная","Active"):T("Сбалансированная","Balanced")){Checked=prefs.Behavior==value};item.Click+=delegate{prefs.Behavior=chosen;owl.Motion=EffectiveMotion;Save();};behaviorMenu.DropDownItems.Add(item);}m.Items.Add(behaviorMenu);
      var attentionMenu=new Forms.ToolStripMenuItem(T("Когда звать меня","When to call me"));var idleMenu=new Forms.ToolStripMenuItem(T("Без действий","Input idle time"));foreach(int seconds in new[]{30,60,120,300}){int chosen=seconds;var item=new Forms.ToolStripMenuItem(seconds+T(" с"," s")){Checked=prefs.AttentionIdleSeconds==seconds};item.Click+=delegate{prefs.AttentionIdleSeconds=chosen;Save();};idleMenu.DropDownItems.Add(item);}attentionMenu.DropDownItems.Add(idleMenu);var repeatMenu=new Forms.ToolStripMenuItem(T("Повтор зова","Repeat interval"));foreach(int seconds in new[]{0,60,180,300,600}){int chosen=seconds;var item=new Forms.ToolStripMenuItem(seconds==0?T("Один раз на событие","Once per episode"):seconds+T(" с"," s")){Checked=prefs.AttentionRepeatSeconds==seconds};item.Click+=delegate{prefs.AttentionRepeatSeconds=chosen;Save();};repeatMenu.DropDownItems.Add(item);}attentionMenu.DropDownItems.Add(repeatMenu);var countMenu=new Forms.ToolStripMenuItem(T("Сколько раз звать","Call limit"));foreach(int count in new[]{0,1,3,5,10}){int chosen=count;var item=new Forms.ToolStripMenuItem(count==0?T("Пока не отвечу","Until I respond"):count.ToString()){Checked=prefs.AttentionMaxCalls==count};item.Click+=delegate{prefs.AttentionMaxCalls=chosen;Save();};countMenu.DropDownItems.Add(item);}attentionMenu.DropDownItems.Add(countMenu);m.Items.Add(attentionMenu);
      var autoMode=new Forms.ToolStripMenuItem(T("Автопереход: табло / рабочий стол","Automatic dashboard / desktop")){Checked=prefs.Mode=="auto"};autoMode.Click+=delegate{prefs.Mode=prefs.Mode=="auto"?"desktop":"auto";UpdateDocking();Save();};m.Items.Add(autoMode);
      var audioPreview=new Forms.ToolStripMenuItem(T("Прослушать сигналы","Preview notification sounds"));
      foreach(string kind in new string[]{"alert","event","attention"}){string k=kind;string label=k=="alert"?T("Проблема","Problem"):k=="attention"?T("Нужен человек","Person needed"):T("Обычное событие","Normal event");audioPreview.DropDownItems.Add(label,null,delegate{PlaySound(k,true);});}m.Items.Add(audioPreview);
      var customMenu=new Forms.ToolStripMenuItem(T("Свои звуки","Custom sounds"));foreach(string kind in new[]{"event","attention","alert"}){string k=kind;var item=new Forms.ToolStripMenuItem(k=="alert"?T("Проблема","Problem"):k=="attention"?T("Нужен человек","Person needed"):T("Обычное событие","Normal event"));item.DropDownItems.Add(T("Выбрать WAV…","Choose WAV…"),null,delegate{SoundAction("import",k);});item.DropDownItems.Add(T("Прослушать","Preview"),null,delegate{SoundAction("preview",k);});item.DropDownItems.Add(T("Вернуть встроенный","Restore built-in"),null,delegate{SoundAction("reset",k);});customMenu.DropDownItems.Add(item);}m.Items.Add(customMenu);
      var speechPreview=new Forms.ToolStripMenuItem(T("Посмотреть реплики · без звука","Preview speech bubbles · silent"));
      foreach(string kind in new string[]{"alert","event","attention"}){string k=kind;string label=k=="alert"?T("Проблема","Problem"):k=="attention"?T("Нужен человек","Person needed"):T("Обычное событие","Normal event");speechPreview.DropDownItems.Add(label,null,delegate{Reveal();demoUntil=DateTime.UtcNow.AddSeconds(7);ApplyMood(k=="alert"?"alert":k=="attention"?"attention":"happy",false);ShowEventBubble(k,T("Это пример реплики. Реальные процессы не изменяются.","This is a preview. Your real processes are unchanged."),true);});}m.Items.Add(speechPreview);
      var volume=new Forms.ToolStripMenuItem(T("Громкость совы","Owl volume"));foreach(double v in new double[]{0,0.25,0.5,0.75,1}){double level=v;var item=new Forms.ToolStripMenuItem((int)(v*100)+"%"){Checked=Math.Abs(prefs.Volume-v)<0.01};item.Click+=delegate{prefs.Volume=level;Save();};volume.DropDownItems.Add(item);}m.Items.Add(volume);
      var sound=new Forms.ToolStripMenuItem(T("Тихие звуки (редко)","Soft sounds (infrequent)")){Checked=prefs.Sound};sound.Click+=delegate{prefs.Sound=!prefs.Sound;Save();};m.Items.Add(sound);
      var opacityMenu=new Forms.ToolStripMenuItem(T("Непрозрачность совы","Owl opacity"));foreach(double value in new[]{0.45,0.60,0.75,0.90,1.00}){double chosen=value;var item=new Forms.ToolStripMenuItem((int)Math.Round(value*100)+"%"){Checked=Math.Abs(prefs.Opacity-value)<0.001};item.Click+=delegate{prefs.Opacity=chosen;EnsurePresentation();Save();};opacityMenu.DropDownItems.Add(item);}m.Items.Add(opacityMenu);
      var demo=new Forms.ToolStripMenuItem(T("Посмотреть эмоции · демо","Preview emotions · demo"));foreach(string s in new string[]{"calm","working","happy","attention","alert","thinking","resting","bored","offline"}){string v=s;demo.DropDownItems.Add(MoodLabel(v),null,delegate{demoUntil=DateTime.UtcNow.AddSeconds(8);ApplyMood(v,false);if(v=="alert")Chirp(v);});}m.Items.Add(demo);
      m.Items.Add("Русский / English",null,delegate{prefs.Language=prefs.Language=="ru"?"en":"ru";Save();});m.Items.Add(new Forms.ToolStripSeparator());m.Items.Add(T("Скрыть / свернуть в трей","Hide / minimize to tray"),null,delegate{HideOwl();});m.Items.Add(T("Закрыть только виджет","Exit widget only"),null,delegate{Close();});return m;
    }
    void BuildTray(){string icon=Path.Combine(root,"widget","VabesWidget.ico");if(File.Exists(icon))tray.Icon=new System.Drawing.Icon(icon);else using(var bitmap=new System.Drawing.Bitmap(Path.Combine(root,"brand","exports","mark-champagne-64.png")))tray.Icon=System.Drawing.Icon.FromHandle(bitmap.GetHicon());tray.Text="Vabes";tray.Visible=true;tray.MouseClick+=delegate(object sender,Forms.MouseEventArgs e){if(e.Button==Forms.MouseButtons.Left)Reveal();};tray.ContextMenuStrip=Menu();tray.ContextMenuStrip.Opening+=delegate{var fresh=Menu();tray.ContextMenuStrip.Items.Clear();while(fresh.Items.Count>0)tray.ContextMenuStrip.Items.Add(fresh.Items[0]);fresh.Dispose();};}
    void SelfTest(){
      OwlBridge.SelfTest();DashboardWindow.SelfTest();FlightAssist.SelfTest();CustomOwlSounds.SelfTest();OwlAvatar.SelfTest();AttentionFlowSelfTest();OwlNoticePolicy.SelfTest();string dir=Path.Combine(root,".tmp","owl-widget-selftest");Directory.CreateDirectory(dir);Width=Height=160;
      foreach(string s in new string[]{"calm","working","happy","attention","alert","thinking","resting","bored","offline"}){owl.RenderPose(s,2.7);owl.Measure(new Size(256,256));owl.Arrange(new Rect(0,0,256,256));owl.UpdateLayout();var png=new PngBitmapEncoder();var image=new RenderTargetBitmap(256,256,96,96,PixelFormats.Pbgra32);image.Render(owl);png.Frames.Add(BitmapFrame.Create(image));using(var file=File.Create(Path.Combine(dir,s+".png")))png.Save(file);}
      int maxBubbleHeight=0;connected=true;working=2;total=5;decisions=3;alerts=1;mood="attention";
      foreach(string kind in new string[]{"attention","status"}){
        var bubble=BuildEventBubble(kind,T("Агент ждёт подтверждения. Загляни в табло, когда будет удобно. Дополнительные сведения останутся в табло.","An agent needs approval. Check the dashboard when convenient. Additional details stay in the dashboard."),true);bubble.Measure(new Size(205,double.PositiveInfinity));int bubbleHeight=(int)Math.Ceiling(bubble.DesiredSize.Height);maxBubbleHeight=Math.Max(maxBubbleHeight,bubbleHeight);if(bubble.DesiredSize.Width!=205||bubbleHeight>(kind=="status"?130:110))throw new Exception("Compact speech bounds failed");bubble.Arrange(new Rect(0,0,205,bubbleHeight));bubble.UpdateLayout();var bubbleImage=new RenderTargetBitmap(205,bubbleHeight,96,96,PixelFormats.Pbgra32);bubbleImage.Render(bubble);var bubblePng=new PngBitmapEncoder();bubblePng.Frames.Add(BitmapFrame.Create(bubbleImage));using(var file=File.Create(Path.Combine(dir,kind=="status"?"status-bubble-preview.png":"event-bubble-preview.png")))bubblePng.Save(file);
      }
      if(OwlState.Select(false,2,1,1,1)!="offline"||OwlState.Select(true,2,1,1,1)!="alert"||OwlState.Select(true,2,1,0,1)!="attention"||OwlState.Select(true,2,0,0,1)!="thinking"||OwlState.Select(true,2,0,0,0)!="working"||OwlState.Select(true,0,0,0,0)!="calm")throw new Exception("Mood priority test failed");
      EnsurePresentation();if(!Topmost||!NativeTopmost||!prefs.AlwaysOnTop||Opacity<0.45||Opacity>1||ClampOpacity(0)!=0.45||ClampOpacity(2)!=1||ClampOpacity(double.NaN)!=1)throw new Exception("Desktop presentation invariant failed");

      File.WriteAllText(Path.Combine(dir,"result.json"),json.Serialize(new{allowsTransparency=AllowsTransparency,backgroundAlpha=0,topmost=Topmost,nativeTopmost=NativeTopmost,opacity=Opacity,opacityMin=0.45,opacityMax=1,defaultVolume=new Preferences().Volume,defaultSize=96,emotionCount=9,renderer="cached vector rig",idleFrameLimit=32,statusPriority="passed",bridgeOriginAndLeaseTests="passed",attentionPolicyTests="passed",customSoundTests="passed",recoveryPolicyTests="passed with fake HTTP only",soundKinds=3,eventSpeechSeconds=6.5,manualSpeechSeconds=5,comicWidth=205,maxComicHeight=maxBubbleHeight,singleClickDelayMs=Forms.SystemInformation.DoubleClickTime+30,automaticSpeechButtons=0,manualSpeechButtons=2,manualFlightSeconds=4,attentionIdleSeconds=prefs.AttentionIdleSeconds,attentionRepeatSeconds=prefs.AttentionRepeatSeconds,attentionMaxCalls=prefs.AttentionMaxCalls,attentionFlightSeconds=AttentionSeriesSeconds,attentionLapsPerSeries=3,attentionHoverSeconds=3,attentionLandingSeconds=1.5,attentionPairCalls=2,attentionPairGapMs=1200,attentionWaitingSticky=true,trajectoryAndPairTests="passed",pointerPoseTests="passed",noticePriorityTests="passed",passiveRearmSeconds=30,liveControlRequests=0}));
    }
  }
  public static class Program{
    [STAThread]public static void Main(string[] args){bool testing=Array.IndexOf(args,"--self-test")>=0,created;using(var gate=new Mutex(true,"Local\\VabesOwlWidget",out created)){if(!created&&!testing){try{using(var ev=EventWaitHandle.OpenExisting("Local\\VabesOwlReveal"))ev.Set();}catch{}return;}var app=new Application();var window=new OwlWindow(testing,Array.IndexOf(args,"--diagnostics")>=0);using(var reveal=new EventWaitHandle(false,EventResetMode.AutoReset,"Local\\VabesOwlReveal")){var reg=ThreadPool.RegisterWaitForSingleObject(reveal,delegate{window.Dispatcher.BeginInvoke(new Action(window.Reveal));},null,-1,false);app.Run(window);reg.Unregister(null);}}}
  }
}
