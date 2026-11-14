using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Web.Script.Serialization;
using VabesCompanion;

namespace VabesCompanion {
  public sealed class OwlAudioSettings {
    public bool FlightSound;
    public string Theme;
    public Dictionary<string,string> Assignments;
  }
  public static class CustomOwlSounds {
    public static bool ValidRole(string role){return role=="event";}
    public static bool ValidId(string id){return id=="owl-event";}
  }
  public static class FlightSoundLeases {
    public static bool ValidClient(string client){return !string.IsNullOrEmpty(client);}
  }
}

public static class BoardRecoveryLogTests {
  static int assertions;
  static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
  static void Check(bool value,string message){assertions++;if(!value)throw new Exception(message);}
  static Dictionary<string,object> Snapshot(string root){
    return Json.Deserialize<Dictionary<string,object>>(Json.Serialize(BoardRecoveryLogs.ReadFromRoot(root)));
  }
  static HttpWebResponse Request(int port,string method,string origin,string path){
    var request=(HttpWebRequest)WebRequest.Create("http://127.0.0.1:"+port+path);
    request.Method=method;request.Proxy=null;request.Timeout=3000;request.ReadWriteTimeout=3000;
    if(origin!=null)request.Headers["Origin"]=origin;
    if(method=="OPTIONS")request.Headers["Access-Control-Request-Method"]="GET";
    try{return (HttpWebResponse)request.GetResponse();}
    catch(WebException error){if(error.Response==null)throw;return (HttpWebResponse)error.Response;}
  }
  public static int Main(){
    string root=Path.Combine(Path.GetTempPath(),"vabes-recovery-logs-"+Guid.NewGuid().ToString("N"));
    string directory=Path.Combine(root,".tmp");
    Directory.CreateDirectory(directory);
    try{
      var empty=Snapshot(root);
      Check((string)empty["recovery"]==""&&(string)empty["monitor"]=="","Missing fixed logs should be empty");
      string recovery=Path.Combine(directory,"board-recovery.log");
      string monitor=Path.Combine(directory,"loops-monitor-server.log");
      string other=Path.Combine(directory,"other.log");
      string providerKey="sk-"+new string('Z',24);
      File.WriteAllText(recovery,"started\ntoken=owner-secret\n"+providerKey+"\n{\"api_key\":\"quoted secret value\"}\nend\n",Encoding.UTF8);
      File.WriteAllText(monitor,new string('a',30000)+"\nmonitor started\n",Encoding.UTF8);
      File.WriteAllText(other,"DO_NOT_READ",Encoding.UTF8);
      var snapshot=Snapshot(root);
      string start=(string)snapshot["recovery"],server=(string)snapshot["monitor"];
      Check(start.Contains("started")&&start.Contains("end"),"Recovery log content missing");
      Check(!start.Contains("owner-secret")&&!start.Contains(providerKey)&&!start.Contains("quoted secret value")&&start.Contains("[SECRET]"),"Secrets leaked");
      Check(server.Length<=BoardRecoveryLogs.MaxBytesPerFile&&server.EndsWith("monitor started\n"),"Monitor tail exceeded cap or lost newest line");
      Check(!start.Contains("DO_NOT_READ")&&!server.Contains("DO_NOT_READ"),"Unlisted file was read");
      File.WriteAllText(recovery,new string('x',30000)+"partial-secret\nfinal line\n",Encoding.UTF8);
      string safeTail=(string)Snapshot(root)["recovery"];
      Check(!safeTail.Contains("partial-secret")&&safeTail.Contains("final line"),"A cut log line leaked unredacted content");
      File.WriteAllText(recovery,"-----BEGIN PRIVATE KEY-----\nmaterial\n",Encoding.UTF8);
      Check((string)Snapshot(root)["recovery"]=="[REDACTED LOG CONTENT]","Private-key log was exposed");

      using(var bridge=new OwlBridge(()=>new{app="test"},()=>{},(a,b,c,d,e,f,g,h)=>{},null,null,0)){
        bridge.Start();Check(bridge.Running,"Fixture bridge did not bind");
        int port=bridge.BoundPort;
        using(var ok=Request(port,"GET","http://127.0.0.1:7090","/recovery-log")){
          Check(ok.StatusCode==HttpStatusCode.OK,"Authorized GET failed");
          Check(ok.Headers["Access-Control-Allow-Origin"]=="http://127.0.0.1:7090","CORS origin mismatch");
          Check(ok.Headers["Cache-Control"]=="no-store","Log response cacheable");
          using(var reader=new StreamReader(ok.GetResponseStream()))Check(reader.ReadToEnd().Contains("\"recovery\""),"Expected JSON fields absent");
        }
        using(var noOrigin=Request(port,"GET",null,"/recovery-log"))Check(noOrigin.StatusCode==HttpStatusCode.Forbidden,"No-origin GET accepted");
        using(var evil=Request(port,"GET","https://example.test","/recovery-log"))Check(evil.StatusCode==HttpStatusCode.Forbidden,"Foreign Origin accepted");
        using(var post=Request(port,"POST","http://127.0.0.1:7090","/recovery-log"))Check(post.StatusCode==HttpStatusCode.MethodNotAllowed,"POST accepted");
        using(var query=Request(port,"GET","http://127.0.0.1:7090","/recovery-log?path=other.log"))Check(query.StatusCode==HttpStatusCode.NotFound,"Arbitrary path query accepted");
        using(var preflight=Request(port,"OPTIONS","http://127.0.0.1:7090","/recovery-log"))Check(preflight.StatusCode==HttpStatusCode.NoContent,"GET preflight rejected");
      }
      Console.WriteLine("PASS: "+assertions+" bounded recovery-log and loopback-route assertions; no monitor, widget window, provider or cycle launched.");
      return 0;
    }catch(Exception error){Console.Error.WriteLine(error);return 1;}
    finally{
      foreach(string name in new[]{"board-recovery.log","loops-monitor-server.log","other.log"}){string file=Path.Combine(directory,name);if(File.Exists(file))File.Delete(file);}
      Directory.Delete(directory);Directory.Delete(root);
    }
  }
}
