using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace VabesCompanion {
  internal enum BoardRecoveryResult { Accepted, Busy, Unavailable }

  internal sealed class BoardRecoveryGate {
    const long CooldownMilliseconds=10000;
    readonly object gate=new object();
    readonly Func<Task> launch;
    readonly Func<long> now;
    Task active;
    long nextAttempt;

    internal BoardRecoveryGate(Func<Task> launch,Func<long> now){this.launch=launch;this.now=now;}

    internal BoardRecoveryResult Request(){
      lock(gate){
        if(active!=null||now()<nextAttempt)return BoardRecoveryResult.Busy;
        nextAttempt=now()+CooldownMilliseconds;
        try{active=launch();}catch{return BoardRecoveryResult.Unavailable;}
        if(active==null)return BoardRecoveryResult.Unavailable;
        active.ContinueWith(delegate(Task finished){
          if(finished.IsFaulted){var observed=finished.Exception;}
          lock(gate){active=null;nextAttempt=now()+CooldownMilliseconds;}
        },CancellationToken.None,TaskContinuationOptions.ExecuteSynchronously,TaskScheduler.Default);
        return BoardRecoveryResult.Accepted;
      }
    }
  }

  internal static class BoardRecoveryLogs {
    internal const int MaxBytesPerFile=16384;
    static readonly Regex knownSecrets=new Regex(@"\b(?:[0-9]{8,10}:[A-Za-z0-9_-]{30,}|sk[-_][A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{20,})\b|Bearer\s+[^\s,;]+",RegexOptions.IgnoreCase|RegexOptions.Compiled);
    static readonly Regex namedSecrets=new Regex(@"\b(token|password|secret|api[_-]?key)\b[""']?\s*[:=]\s*(?:""[^""]*""|'[^']*'|[^\s,;}\]]+)",RegexOptions.IgnoreCase|RegexOptions.Compiled);
    static bool Regular(string path,bool directory){
      if(!File.Exists(path)&&!Directory.Exists(path))return false;
      var attributes=File.GetAttributes(path);
      return (attributes&FileAttributes.ReparsePoint)==0&&((attributes&FileAttributes.Directory)!=0)==directory;
    }
    static string Tail(string file){
      if(!Regular(file,false))return "";
      using(var stream=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete)){
        long length=stream.Length;
        var count=(int)Math.Min(MaxBytesPerFile,length);
        if(count==0)return "";
        stream.Seek(-count,SeekOrigin.End);
        var bytes=new byte[count];int read=0;
        while(read<count){int next=stream.Read(bytes,read,count-read);if(next==0)break;read+=next;}
        var text=Encoding.UTF8.GetString(bytes,0,read);
        if(length>count){int firstNewline=text.IndexOf('\n');if(firstNewline<0)return "";text=text.Substring(firstNewline+1);}
        int lastNewline=text.LastIndexOf('\n');if(lastNewline<0)return "";
        text=text.Substring(0,lastNewline+1);
        if(text.IndexOf("PRIVATE KEY",StringComparison.OrdinalIgnoreCase)>=0)return "[REDACTED LOG CONTENT]";
        text=knownSecrets.Replace(text,"[SECRET]");
        text=namedSecrets.Replace(text,"$1=[SECRET]");
        return text.Length>MaxBytesPerFile?text.Substring(text.Length-MaxBytesPerFile):text;
      }
    }
    internal static object ReadFromRoot(string root){
      try{
        string full=Path.GetFullPath(root),directory=Path.Combine(full,".tmp");
        if(!Regular(full,true)||!Regular(directory,true))return new{ok=true,recovery="",monitor=""};
        return new{ok=true,recovery=Tail(Path.Combine(directory,"board-recovery.log")),monitor=Tail(Path.Combine(directory,"loops-monitor-server.log"))};
      }catch(IOException){return new{ok=true,recovery="",monitor=""};}
       catch(UnauthorizedAccessException){return new{ok=true,recovery="",monitor=""};}
    }
    internal static object ReadForWidget(){
      string widget=Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd(Path.DirectorySeparatorChar,Path.AltDirectorySeparatorChar);
      if(!string.Equals(Path.GetFileName(widget),"widget",StringComparison.OrdinalIgnoreCase))return new{ok=true,recovery="",monitor=""};
      return ReadFromRoot(Path.GetDirectoryName(widget));
    }
  }

  // Loopback-only dashboard UI and explicit recovery requests. A short lease prevents stale
  // browser tabs from leaving the desktop companion hidden indefinitely.
  public sealed class PresenceLeases {
    readonly Dictionary<string,DateTime> visible=new Dictionary<string,DateTime>();
    readonly object gate=new object();
    public bool Set(string client,bool isVisible,DateTime now) {
      if(string.IsNullOrEmpty(client)||client.Length>96)return false;
      lock(gate) {
        Expire(now);
        if(!isVisible){visible.Remove(client);return true;}
        if(!visible.ContainsKey(client)&&visible.Count>=32)return false;
        visible[client]=now.AddSeconds(14);return true;
      }
    }
    void Expire(DateTime now) {var expired=new List<string>();foreach(var p in visible)if(p.Value<=now)expired.Add(p.Key);foreach(string key in expired)visible.Remove(key);}
    public bool HasVisible(DateTime now){lock(gate){Expire(now);return visible.Count>0;}}
  }
  public sealed class OwlBridge:IDisposable {
    static readonly Stopwatch recoveryClock=Stopwatch.StartNew();
    readonly TcpListener server;
    readonly SemaphoreSlim slots=new SemaphoreSlim(6,6);
    readonly PresenceLeases leases=new PresenceLeases();
    readonly Func<object> status;
    readonly Action changed;
    readonly Action<bool?,double?,string,double?,int?,int?,bool?,int?> settings;
    readonly Action dashboard;
    readonly Action flight;
    readonly Action<string,string> soundAction;
    readonly Action acknowledge;
    readonly Func<OwlAudioSettings,bool> audioSettings;
    readonly Action<string,bool,int> flightLease;
    readonly Func<string,bool> heroSettings;
    readonly BoardRecoveryGate recovery;
    volatile bool stopped;
    public bool Running {get;private set;}
    public bool DashboardVisible {get{return leases.HasVisible(DateTime.UtcNow);}}
    public OwlBridge(Func<object> getStatus,Action presenceChanged,Action<bool?,double?,string,double?,int?,int?,bool?,int?> applySettings,Action toggleDashboard=null,Action requestFlight=null,Action<string,string> changeSound=null,Action acknowledgeAttention=null,Func<OwlAudioSettings,bool> applyAudioSettings=null,Action<string,bool,int> setFlightLease=null,Func<string,bool> applyHeroSettings=null):this(getStatus,presenceChanged,applySettings,toggleDashboard,requestFlight,changeSound,acknowledgeAttention,applyAudioSettings,setFlightLease,applyHeroSettings,7091){}
    internal OwlBridge(Func<object> getStatus,Action presenceChanged,Action<bool?,double?,string,double?,int?,int?,bool?,int?> applySettings,Action toggleDashboard,Action requestFlight,int port):this(getStatus,presenceChanged,applySettings,toggleDashboard,requestFlight,null,null,null,null,port){}
    internal OwlBridge(Func<object> getStatus,Action presenceChanged,Action<bool?,double?,string,double?,int?,int?,bool?,int?> applySettings,Action toggleDashboard,Action requestFlight,Action<string,string> changeSound,Action acknowledgeAttention,int port):this(getStatus,presenceChanged,applySettings,toggleDashboard,requestFlight,changeSound,acknowledgeAttention,null,null,port){}
    internal OwlBridge(Func<object> getStatus,Action presenceChanged,Action<bool?,double?,string,double?,int?,int?,bool?,int?> applySettings,Action toggleDashboard,Action requestFlight,Action<string,string> changeSound,Action acknowledgeAttention,Func<OwlAudioSettings,bool> applyAudioSettings,Action<string,bool,int> setFlightLease,int port):this(getStatus,presenceChanged,applySettings,toggleDashboard,requestFlight,changeSound,acknowledgeAttention,applyAudioSettings,setFlightLease,null,port){}
    internal OwlBridge(Func<object> getStatus,Action presenceChanged,Action<bool?,double?,string,double?,int?,int?,bool?,int?> applySettings,Action toggleDashboard,Action requestFlight,Action<string,string> changeSound,Action acknowledgeAttention,Func<OwlAudioSettings,bool> applyAudioSettings,Action<string,bool,int> setFlightLease,Func<string,bool> applyHeroSettings,int port,BoardRecoveryGate recovery=null){status=getStatus;changed=presenceChanged;settings=applySettings;dashboard=toggleDashboard;flight=requestFlight;soundAction=changeSound;acknowledge=acknowledgeAttention;audioSettings=applyAudioSettings;flightLease=setFlightLease;heroSettings=applyHeroSettings;this.recovery=recovery??new BoardRecoveryGate(LaunchRecovery,delegate{return recoveryClock.ElapsedMilliseconds;});server=new TcpListener(IPAddress.Loopback,port);}
    static Task LaunchRecovery(){
      string widget=Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd(Path.DirectorySeparatorChar,Path.AltDirectorySeparatorChar);
      if(!string.Equals(Path.GetFileName(widget),"widget",StringComparison.OrdinalIgnoreCase))return null;
      string root=Path.GetDirectoryName(widget),launch=Path.Combine(root,"launch"),app=Path.Combine(root,"app");
      string script=Path.Combine(launch,"recover-monitor.ps1"),monitor=Path.Combine(app,"monitor.mjs");
      if(!File.Exists(script)||!File.Exists(monitor))return null;
      foreach(string path in new[]{root,widget,launch,app,script,monitor})if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)return null;
      string shell=Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe");
      var info=new ProcessStartInfo(shell,"-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File \""+script+"\""){
        WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden
      };
      Process process=Process.Start(info);
      if(process==null)return null;
      return Task.Factory.StartNew(delegate{using(process)process.WaitForExit();},CancellationToken.None,TaskCreationOptions.LongRunning,TaskScheduler.Default);
    }
    internal int BoundPort {get{return ((IPEndPoint)server.LocalEndpoint).Port;}}
    public void Start(){try{server.Start(8);Running=true;Task.Factory.StartNew(Accept,TaskCreationOptions.LongRunning);}catch(SocketException){Running=false;}}
    public static bool AllowedOrigin(string origin){return origin=="http://127.0.0.1:7090"||origin=="http://localhost:7090";}
    void Accept(){while(!stopped){try{var client=server.AcceptTcpClient();if(!slots.Wait(0)){client.Close();continue;}Task.Factory.StartNew(delegate{try{Handle(client);}finally{client.Close();slots.Release();}});}catch(SocketException){if(stopped)return;}catch(ObjectDisposedException){return;}}}
    static string Header(Stream stream){var bytes=new List<byte>();int last=0;while(bytes.Count<8192){int b=stream.ReadByte();if(b<0)throw new IOException();bytes.Add((byte)b);last=((last<<8)|b);if(last==0x0d0a0d0a)return Encoding.ASCII.GetString(bytes.ToArray());}throw new IOException("Header too large");}
    static void DrainSmallBody(Stream stream,Dictionary<string,string> headers){int length;if(!headers.ContainsKey("Content-Length")||!int.TryParse(headers["Content-Length"],out length)||length<1||length>1024)return;var buffer=new byte[length];int read=0;while(read<length){int n=stream.Read(buffer,read,length-read);if(n==0)break;read+=n;}}
    void Handle(TcpClient client){
      try{
        client.ReceiveTimeout=2500;client.SendTimeout=2500;var stream=client.GetStream();string[] lines=Header(stream).Split(new string[]{"\r\n"},StringSplitOptions.None);
        string[] request=lines[0].Split(' ');if(request.Length!=3)return;
        string method=request[0],path=request[1];var headers=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        for(int i=1;i<lines.Length;i++){int n=lines[i].IndexOf(':');if(n>0){string key=lines[i].Substring(0,n).Trim();if(headers.ContainsKey(key)){Reply(stream,400,null,new{ok=false});return;}headers[key]=lines[i].Substring(n+1).Trim();}}
        string origin=headers.ContainsKey("Origin")?headers["Origin"]:null;
        if(origin!=null&&!AllowedOrigin(origin)){DrainSmallBody(stream,headers);Reply(stream,403,null,new{ok=false});return;}
        bool soundRoute=path=="/sounds/import"||path=="/sounds/preview"||path=="/sounds/reset";
        if(path!="/status"&&path!="/recovery-log"&&path!="/presence"&&path!="/settings"&&path!="/dashboard"&&path!="/recover"&&path!="/flight"&&path!="/acknowledge"&&path!="/sounds/flight"&&!soundRoute){Reply(stream,404,origin,new{ok=false});return;}
        if(headers.ContainsKey("Transfer-Encoding")){Reply(stream,400,origin,new{ok=false});return;}
        if(method=="OPTIONS"){
          if(origin==null){Reply(stream,403,null,new{ok=false});return;}
          string asked=headers.ContainsKey("Access-Control-Request-Method")?headers["Access-Control-Request-Method"]:"";
          string requestedHeaders=headers.ContainsKey("Access-Control-Request-Headers")?headers["Access-Control-Request-Headers"]:"";
          if((path!="/status"&&path!="/recovery-log"&&asked!="POST")||((path=="/status"||path=="/recovery-log")&&asked!="GET")||(requestedHeaders!=""&&!requestedHeaders.Equals("content-type",StringComparison.OrdinalIgnoreCase))){Reply(stream,403,origin,new{ok=false});return;}
          Reply(stream,204,origin,null);return;
        }
        if(path=="/status"&&method=="GET"){Reply(stream,200,origin,status());return;}
        if(path=="/recovery-log"){if(method!="GET"){Reply(stream,405,origin,new{ok=false});return;}if(origin==null){Reply(stream,403,null,new{ok=false});return;}Reply(stream,200,origin,BoardRecoveryLogs.ReadForWidget());return;}
        if(path=="/status"||method!="POST"){Reply(stream,405,origin,new{ok=false});return;}
        if(origin==null){DrainSmallBody(stream,headers);Reply(stream,403,null,new{ok=false});return;}
        string type=headers.ContainsKey("Content-Type")?headers["Content-Type"]:"";int length;
        if(!type.Split(';')[0].Trim().Equals("application/json",StringComparison.OrdinalIgnoreCase)||!headers.ContainsKey("Content-Length")||!int.TryParse(headers["Content-Length"],out length)||length<1||length>1024){if(path=="/recover")DrainSmallBody(stream,headers);Reply(stream,400,origin,new{ok=false});return;}
        var data=new byte[length];int read=0;while(read<length){int n=stream.Read(data,read,length-read);if(n==0)throw new IOException();read+=n;}
        Dictionary<string,object> body;
        try{body=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(new UTF8Encoding(false,true).GetString(data));}catch{Reply(stream,400,origin,new{ok=false});return;}
        if(path=="/recover"){
          if(body==null||body.Count!=0){Reply(stream,400,origin,new{ok=false});return;}
          var result=recovery.Request();
          if(result==BoardRecoveryResult.Accepted)Reply(stream,202,origin,new{ok=true,accepted=true,status="accepted"});
          else if(result==BoardRecoveryResult.Busy)Reply(stream,409,origin,new{ok=false,busy=true,status="busy"});
          else Reply(stream,503,origin,new{ok=false,status="unavailable"});
          return;
        }
        if(path=="/sounds/flight"){
          string leaseClient;bool playing;int milliseconds;if(flightLease==null||!ParseFlightLease(body,out leaseClient,out playing,out milliseconds)){Reply(stream,400,origin,new{ok=false});return;}
          flightLease(leaseClient,playing,milliseconds);Reply(stream,200,origin,new{ok=true,requested=true});return;
        }
        if(soundRoute){
          object kind;if(body==null||body.Count!=1||!body.TryGetValue("kind",out kind)||!(kind is string)||!CustomOwlSounds.ValidRole((string)kind)||soundAction==null){Reply(stream,400,origin,new{ok=false});return;}
          soundAction(path.Substring("/sounds/".Length),(string)kind);Reply(stream,200,origin,new{ok=true,requested=true});return;
        }
        if(path=="/dashboard"||path=="/flight"||path=="/acknowledge"){
          var action=path=="/dashboard"?dashboard:path=="/flight"?flight:acknowledge;
          if(body==null||body.Count!=0||action==null){Reply(stream,400,origin,new{ok=false});return;}
          action();Reply(stream,200,origin,new{ok=true,requested=true});return;
        }
        if(path=="/settings"){
          if(body==null||body.Count==0){Reply(stream,400,origin,new{ok=false});return;}
          bool? sound=null;double? volume=null;string behavior=null;double? opacity=null;int? idle=null,repeat=null,maxCalls=null;bool? motion=null;var audio=new OwlAudioSettings();bool hasAudio=false;string heroId=null;
          foreach(var item in body){
            if(item.Key=="heroId"&&item.Value is string){heroId=(string)item.Value;}
            else if(item.Key=="flightSound"&&item.Value is bool){audio.FlightSound=(bool)item.Value;hasAudio=true;}
            else if(item.Key=="soundTheme"&&item.Value is string&&((string)item.Value=="owl"||(string)item.Value=="system")){audio.Theme=(string)item.Value;hasAudio=true;}
            else if(item.Key=="soundAssignments"){
              var map=item.Value as Dictionary<string,object>;if(map==null||map.Count==0||map.Count>5){Reply(stream,400,origin,new{ok=false});return;}audio.Assignments=new Dictionary<string,string>();
              foreach(var choice in map){if(!CustomOwlSounds.ValidRole(choice.Key)||!(choice.Value is string)||((string)choice.Value!="custom"&&!CustomOwlSounds.ValidId((string)choice.Value))){Reply(stream,400,origin,new{ok=false});return;}audio.Assignments[choice.Key]=(string)choice.Value;}hasAudio=true;
            }
            else if(item.Key=="sound"&&item.Value is bool)sound=(bool)item.Value;
            else if(item.Key=="motion"&&item.Value is bool)motion=(bool)item.Value;
            else if(item.Key=="volume"&&(item.Value is int||item.Value is long||item.Value is decimal||item.Value is double)){
              double value=Convert.ToDouble(item.Value);if(double.IsNaN(value)||double.IsInfinity(value)||value<0||value>1){Reply(stream,400,origin,new{ok=false});return;}volume=value;
            }else if(item.Key=="opacity"&&(item.Value is int||item.Value is long||item.Value is decimal||item.Value is double)){
              double value=Convert.ToDouble(item.Value);if(!AllowedOpacity(value)){Reply(stream,400,origin,new{ok=false});return;}opacity=value;
            }else if((item.Key=="attentionIdleSeconds"||item.Key=="attentionRepeatSeconds")&&(item.Value is int||item.Value is long)){
              long value=Convert.ToInt64(item.Value);if(item.Key=="attentionIdleSeconds"){if(!AllowedAttentionIdle(value)){Reply(stream,400,origin,new{ok=false});return;}idle=(int)value;}else{if(!AllowedAttentionRepeat(value)){Reply(stream,400,origin,new{ok=false});return;}repeat=(int)value;}
            }else if(item.Key=="attentionMaxCalls"&&(item.Value is int||item.Value is long)){long value=Convert.ToInt64(item.Value);if(!AllowedAttentionMax(value)){Reply(stream,400,origin,new{ok=false});return;}maxCalls=(int)value;}else if(item.Key=="behavior"&&item.Value is string&&((string)item.Value=="calm"||(string)item.Value=="balanced"||(string)item.Value=="active"))behavior=(string)item.Value;
            else{Reply(stream,400,origin,new{ok=false});return;}
          }
          if(heroId!=null&&(body.Count!=1||heroSettings==null||!heroSettings(heroId))){Reply(stream,400,origin,new{ok=false});return;}
          if(hasAudio&&(audioSettings==null||!audioSettings(audio))){Reply(stream,400,origin,new{ok=false});return;}
          if(heroId==null)settings(sound,volume,behavior,opacity,idle,repeat,motion,maxCalls);Reply(stream,200,origin,status());return;
        }
        if(body==null||!body.ContainsKey("clientId")||!(body["clientId"] is string)||!body.ContainsKey("visible")||!(body["visible"] is bool)||!leases.Set((string)body["clientId"],(bool)body["visible"],DateTime.UtcNow)){Reply(stream,400,origin,new{ok=false});return;}
        changed();Reply(stream,200,origin,status());
      }catch(IOException){}catch(SocketException){}catch(ObjectDisposedException){}catch(Exception){}
    }
    static void Reply(Stream stream,int code,string origin,object body){
      var data=body==null?new byte[0]:Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(body));
      var h=new StringBuilder("HTTP/1.1 "+code+" "+(code==200?"OK":code==202?"Accepted":code==204?"No Content":code==409?"Conflict":code==503?"Service Unavailable":"Request Rejected")+"\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: "+data.Length+"\r\nX-Content-Type-Options: nosniff\r\n");
      if(origin!=null&&AllowedOrigin(origin))h.Append("Access-Control-Allow-Origin: "+origin+"\r\nVary: Origin\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nAccess-Control-Max-Age: 60\r\n");
      h.Append("\r\n");byte[] head=Encoding.ASCII.GetBytes(h.ToString());stream.Write(head,0,head.Length);stream.Write(data,0,data.Length);
    }
    public void Dispose(){stopped=true;Running=false;server.Stop();}
    internal static bool ParseFlightLease(Dictionary<string,object> body,out string client,out bool playing,out int milliseconds){client=null;playing=false;milliseconds=0;if(body==null||body.Count!=3||!body.ContainsKey("clientId")||!(body["clientId"] is string)||!body.ContainsKey("playing")||!(body["playing"] is bool)||!body.ContainsKey("leaseMs")||!(body["leaseMs"] is int))return false;client=(string)body["clientId"];playing=(bool)body["playing"];milliseconds=(int)body["leaseMs"];return FlightSoundLeases.ValidClient(client)&&milliseconds>=1000&&milliseconds<=8000;}
    public static bool AllowedOpacity(double value){return !double.IsNaN(value)&&!double.IsInfinity(value)&&value>=0.45&&value<=1;}
    public static bool AllowedAttentionIdle(long value){return value>=30&&value<=600;}
    public static bool AllowedAttentionMax(long value){return value>=0&&value<=10;}
    public static bool AllowedAttentionRepeat(long value){return value==0||(value>=60&&value<=3600);}
    public static void SelfTest(){
      if(!AllowedOrigin("http://127.0.0.1:7090")||!AllowedOrigin("http://localhost:7090")||AllowedOrigin("https://vabes.app")||AllowedOrigin("http://127.0.0.1:7090.evil.test"))throw new Exception("Origin checks failed");
      var leases=new PresenceLeases();var t=DateTime.UtcNow;
      if(!leases.Set("tab-a",true,t)||!leases.HasVisible(t))throw new Exception("Visible lease failed");
      leases.Set("tab-b",true,t);leases.Set("tab-a",false,t);if(!leases.HasVisible(t))throw new Exception("Multiple tab lease failed");
      if(leases.HasVisible(t.AddSeconds(15)))throw new Exception("Lease expiry failed");
      if(leases.Set(new string('x',97),true,t))throw new Exception("Client limit failed");
      if(!AllowedOpacity(0.45)||!AllowedOpacity(0.75)||!AllowedOpacity(1)||AllowedOpacity(0.44)||AllowedOpacity(1.01)||AllowedOpacity(double.NaN)||AllowedOpacity(double.PositiveInfinity))throw new Exception("Opacity range checks failed");
      if(!AllowedAttentionIdle(30)||!AllowedAttentionIdle(600)||AllowedAttentionIdle(29)||AllowedAttentionIdle(601)||!AllowedAttentionRepeat(0)||!AllowedAttentionRepeat(60)||!AllowedAttentionRepeat(3600)||AllowedAttentionRepeat(-1)||AllowedAttentionRepeat(59)||AllowedAttentionRepeat(3601))throw new Exception("Attention range checks failed");
      if(!AllowedAttentionMax(0)||!AllowedAttentionMax(10)||AllowedAttentionMax(-1)||AllowedAttentionMax(11))throw new Exception("Attention call limit failed");
      string client;bool playing;int ms;var lease=new Dictionary<string,object>{{"clientId","tab-1"},{"playing",true},{"leaseMs",8000}};if(!ParseFlightLease(lease,out client,out playing,out ms)||!playing||ms!=8000)throw new Exception("Flight lease parser failed");lease["leaseMs"]=8001;if(ParseFlightLease(lease,out client,out playing,out ms))throw new Exception("Long flight lease accepted");lease["leaseMs"]=1000;lease["path"]="arbitrary";if(ParseFlightLease(lease,out client,out playing,out ms))throw new Exception("Unexpected flight lease fields accepted");
    }
  }
}
