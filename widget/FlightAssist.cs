using System;
using System.Collections;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace VabesCompanion {
  public sealed class FlightCandidate {
    public int Number;
    public string Identity,Label;
    public bool Stalled,IntentionallyOff;
  }
  public sealed class FlightReview {
    public readonly List<FlightCandidate> Candidates=new List<FlightCandidate>();
    public int Protected,Healthy,Decisions;
    public string ResourceBlock;
    public string Message(bool en) {
      int stalled=0,off=0;foreach(var lane in Candidates){if(lane.Stalled)stalled++;if(lane.IntentionallyOff)off++;}
      var text=new StringBuilder(en?"After this manual check:\n":"После ручной проверки:\n");
      text.Append((en?"Start stopped runs: ":"Запустить остановленные: ")+(Candidates.Count-stalled)+"\n");
      text.Append((en?"Restart stalled runs: ":"Перезапустить зависшие: ")+stalled+"\n");
      if(off>0)text.Append((en?"Includes deliberately stopped runs: ":"Среди них выключенные кнопкой: ")+off+"\n");
      text.Append(en?"\nRestarting a stalled run may interrupt its current iteration.\n":"\nПри перезапуске зависшего цикла текущая итерация может быть прервана.\n");
      text.Append(en?"HOLD, limits, safeguards, and owner decisions remain untouched. Commands are spaced 20 seconds apart.\n\n":"HOLD, лимиты, защита и решения владельца не меняются. Между командами — 20 секунд.\n\n");
      for(int i=0;i<Math.Min(8,Candidates.Count);i++)text.Append(Candidates[i].Label+"\n");
      if(Candidates.Count>8)text.Append((en?"And ":"И ещё ")+(Candidates.Count-8)+"\n");
      text.Append(en?"\nSend these commands?":"\nОтправить эти команды?");return text.ToString();
    }
  }
  public sealed class FlightResult {
    public int Acknowledged,Skipped,Rejected,Uncertain;
    public readonly List<string> Responses=new List<string>();
    public string Summary(bool en) {
      return en?"Dashboard replies: "+Acknowledged+". Skipped: "+Skipped+". Errors: "+(Rejected+Uncertain)+". Check the result.":"Ответов табло: "+Acknowledged+". Пропущено: "+Skipped+". Ошибок: "+(Rejected+Uncertain)+". Проверь результат.";
    }
  }
  // Explicit, reviewed use of the existing local API. No filesystem/process edits,
  // no cap reset, no HOLD release, no owner answers, and no automatic retries.
  public sealed class FlightAssist:IDisposable {
    const string Base="http://127.0.0.1:7090";
    readonly HttpClient client;
    readonly bool ownsClient;
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    readonly Func<CancellationToken,Task> spacing;
    public FlightAssist():this(new HttpClient(),true,delegate(CancellationToken token){return Task.Delay(20000,token);}){}
    FlightAssist(HttpClient transport,bool owned,Func<CancellationToken,Task> wait){client=transport;ownsClient=owned;spacing=wait;client.Timeout=TimeSpan.FromSeconds(35);json.MaxJsonLength=8*1024*1024;}
    static Dictionary<string,object> Map(object value){return value as Dictionary<string,object>;}
    static object Get(Dictionary<string,object> map,string key){object value;return map!=null&&map.TryGetValue(key,out value)?value:null;}
    static string Text(Dictionary<string,object> map,string key){return Convert.ToString(Get(map,key))??"";}
    static bool Truth(object value){if(value==null)return false;if(value is bool)return (bool)value;if(value is string)return ((string)value).Length>0;return true;}
    static double Number(Dictionary<string,object> map,string key){try{return Convert.ToDouble(Get(map,key)??double.NaN);}catch{return double.NaN;}}
    static IEnumerable<Dictionary<string,object>> Rows(object items){var list=items as IEnumerable;if(list==null)yield break;foreach(var item in list){var row=Map(item);if(row!=null)yield return row;}}
    static string ResourceReason(Dictionary<string,object> status){
      var machine=Map(Get(status,"machine"));double ram=Number(machine,"ramFreeGB");
      if(double.IsNaN(ram))return "Неизвестно состояние памяти";
      if(ram<4)return "Недостаточно свободной памяти";
      var disk=Map(Get(machine,"disk"));if(disk!=null){double free=Number(disk,"freeGB");if(double.IsNaN(free)||free<20)return "Недостаточно свободного места";}
      foreach(var alert in Rows(Get(status,"attention")))if(Text(alert,"level")=="red"&&Get(alert,"n")==null)return "Ресурсное предупреждение компьютера";
      return null;
    }
    static bool OwnerBlocked(Dictionary<string,object> status,Dictionary<string,object> lane){
      foreach(var item in Rows(Get(status,"decisions"))){
        if(Truth(Get(item,"answered")))continue;
        double n=Number(item,"n");string key=Text(item,"key"),project=Text(item,"project");
        if(!double.IsNaN(n)){if(n==Number(lane,"n"))return true;continue;}
        if(key!=""){if(key==Text(lane,"key"))return true;continue;}
        if(project!=""){if(project==Text(lane,"project"))return true;continue;}
        return true;
      }
      return false;
    }
    public static FlightReview Inspect(Dictionary<string,object> status){
      if(status==null||!(Get(status,"lanes") is IEnumerable))throw new InvalidOperationException("Dashboard status is incomplete");
      var result=new FlightReview{ResourceBlock=ResourceReason(status)};
      foreach(var decision in Rows(Get(status,"decisions")))if(!Truth(Get(decision,"answered")))result.Decisions++;
      var ids=new HashSet<int>();
      foreach(var lane in Rows(Get(status,"lanes"))){
        double raw=Number(lane,"n");if(double.IsNaN(raw)||raw<1||raw>10000||raw!=(int)raw){result.Protected++;continue;}
        int n=(int)raw;if(!ids.Add(n))throw new InvalidOperationException("Duplicate lane identifiers");
        string state=Text(lane,"state"),power=Text(lane,"power"),note=Text(lane,"note");double cap=Number(lane,"cap"),used=Number(lane,"capUsed"),duplicates=Number(lane,"dup");
        bool stopped=state=="stopped"&&(power=="off"||power=="down")&&!Truth(Get(lane,"procAlive"));
        bool stalled=state=="stuck"&&power=="on"&&Truth(Get(lane,"procAlive"));
        if(!stopped&&!stalled){if(state=="hold"||state=="cap"||power=="hold")result.Protected++;else result.Healthy++;continue;}
        bool protectedLane=result.ResourceBlock!=null||state=="hold"||state=="cap"||power=="hold"||power=="stopping"||Truth(Get(lane,"pendingRestart"))||Truth(Get(lane,"guard"))||duplicates>1||double.IsNaN(cap)||double.IsNaN(used)||(cap>0&&used>=cap)||Regex.IsMatch(note,"HOLD|AUTO.STOP|защит|ресурс|лимит",RegexOptions.IgnoreCase)||OwnerBlocked(status,lane);
        foreach(var alert in Rows(Get(lane,"alerts")))if(Regex.IsMatch(Text(alert,"text"),"AUTO.STOP|защит|HOLD|дневной лимит",RegexOptions.IgnoreCase))protectedLane=true;
        if(protectedLane||result.Candidates.Count>=20){result.Protected++;continue;}
        result.Candidates.Add(new FlightCandidate{Number=n,Identity=Text(lane,"key")+"|"+Text(lane,"lane"),Label="№"+n+" · "+Text(lane,"project")+" · "+Text(lane,"lane"),Stalled=stalled,IntentionallyOff=power=="off"});
      }
      return result;
    }
    async Task<string> Read(string route,CancellationToken token){
      using(var response=await client.GetAsync(Base+route,token)){
        response.EnsureSuccessStatusCode();if(response.Content.Headers.ContentLength>8*1024*1024)throw new InvalidOperationException("Dashboard response too large");
        string body=await response.Content.ReadAsStringAsync();token.ThrowIfCancellationRequested();if(body.Length>8*1024*1024)throw new InvalidOperationException("Dashboard response too large");return body;
      }
    }
    async Task<Dictionary<string,object>> Status(CancellationToken token){return json.Deserialize<Dictionary<string,object>>(await Read("/api/status",token));}
    public async Task<FlightReview> InspectAsync(CancellationToken token){return Inspect(await Status(token));}
    public async Task<FlightResult> ExecuteAsync(FlightReview approved,CancellationToken token){
      if(approved==null)throw new ArgumentNullException("approved");
      var result=new FlightResult();if(approved.Candidates.Count==0)return result;
      string html=await Read("/",token);var match=Regex.Match(html,@"\bconst\s+TOKEN\s*=\s*'([a-f0-9]{32})'\s*;");
      html=null;if(!match.Success)throw new InvalidOperationException("Dashboard control token unavailable");string controlToken=match.Groups[1].Value;
      bool attempted=false;
      foreach(var candidate in approved.Candidates){
        token.ThrowIfCancellationRequested();if(attempted)await spacing(token);
        var fresh=Inspect(await Status(token));FlightCandidate current=fresh.Candidates.Find(delegate(FlightCandidate row){return row.Number==candidate.Number;});
        if(current==null||current.Identity!=candidate.Identity||(!candidate.Stalled&&current.Stalled)){result.Skipped++;continue;}
        attempted=true;
        using(var request=new HttpRequestMessage(HttpMethod.Post,Base+"/api/control")){
          request.Headers.TryAddWithoutValidation("x-loops-token",controlToken);request.Headers.TryAddWithoutValidation("Origin",Base);
          request.Content=new StringContent(json.Serialize(new{action="fix",lane=candidate.Number}),Encoding.UTF8,"application/json");
          try{
            using(var response=await client.SendAsync(request,token)){
              string body=await response.Content.ReadAsStringAsync();token.ThrowIfCancellationRequested();
              if(!response.IsSuccessStatusCode){result.Rejected++;continue;}
              object parsed;try{parsed=json.DeserializeObject(body);}catch{result.Uncertain++;continue;}
              var list=parsed as IList;if(list==null||list.Count==0){result.Uncertain++;continue;}
              result.Acknowledged++;
              foreach(object item in list){string line=Convert.ToString(item);if(line==null)continue;result.Responses.Add(line.Length>240?line.Substring(0,237)+"…":line);if(Regex.IsMatch(line,"ошибка|не удалось|HOLD|лимит|запрещ|нет такого|не Windows",RegexOptions.IgnoreCase))result.Rejected++;}
            }
          }catch(OperationCanceledException){if(token.IsCancellationRequested)throw;result.Uncertain++;}catch(HttpRequestException){result.Uncertain++;}
        }
      }
      controlToken=null;return result;
    }
    public void Dispose(){if(ownsClient)client.Dispose();}
    static Dictionary<string,object> TestMap(string json){return new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(json);}
    static string TestStatus(string lanes,string extra=""){return "{\"machine\":{\"ramFreeGB\":8,\"disk\":{\"freeGB\":30}},\"decisions\":[],\"attention\":[],\"lanes\":["+lanes+"]"+extra+"}";}
    static string TestLane(int n,string fields=""){return "{\"n\":"+n+",\"key\":\"demo\",\"project\":\"Demo\",\"lane\":\"A\",\"state\":\"stopped\",\"power\":\"down\",\"procAlive\":false,\"cap\":20,\"capUsed\":2,\"dup\":0"+fields+"}";}
    sealed class FakeTransport:HttpMessageHandler {
      public readonly Queue<string> States=new Queue<string>();public readonly List<string> Posts=new List<string>();public bool MissingToken;
      protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token){
        string output;
        if(request.Method==HttpMethod.Post){Posts.Add(request.Content.ReadAsStringAsync().Result);output="[\"1 · Demo · A: запущен\"]";}
        else if(request.RequestUri.AbsolutePath=="/")output=MissingToken?"no token":"const TOKEN='11111111111111111111111111111111';";
        else output=States.Dequeue();
        return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(output)});
      }
    }
    public static void SelfTest(){Task.Run(new Action(SelfTestCore)).GetAwaiter().GetResult();}
    static void SelfTestCore(){
      string lane=TestLane(1);if(Inspect(TestMap(TestStatus(lane))).Candidates.Count!=1)throw new Exception("Eligible stopped lane failed");
      foreach(string replacement in new[]{"\"state\":\"cap\"","\"power\":\"hold\"","\"guard\":\"repeated work\"","\"capUsed\":20","\"dup\":2","\"pendingRestart\":true","\"note\":\"AUTO-STOP protection\""}){
        var st=TestMap(TestStatus(lane));var patch=TestMap("{"+replacement+"}");foreach(var row in Rows(st["lanes"])){foreach(var item in patch)row[item.Key]=item.Value;break;}if(Inspect(st).Candidates.Count!=0)throw new Exception("Protected lane accepted");
      }
      var blocked=TestMap(TestStatus(lane));Map(blocked["machine"])["ramFreeGB"]=3;if(Inspect(blocked).Candidates.Count!=0)throw new Exception("Resource guard bypassed");
      var decision=TestMap(TestStatus(lane));decision["decisions"]=new object[]{TestMap("{\"key\":\"demo\",\"answered\":null}")};if(Inspect(decision).Candidates.Count!=0)throw new Exception("Owner decision bypassed");
      var handler=new FakeTransport();handler.States.Enqueue(TestStatus(lane));handler.States.Enqueue(TestStatus(TestLane(1," ,\"state\":\"cap\"")));
      using(var http=new HttpClient(handler))using(var assist=new FlightAssist(http,false,delegate{return Task.FromResult(0);})){
        var review=assist.InspectAsync(CancellationToken.None).Result;var result=assist.ExecuteAsync(review,CancellationToken.None).Result;if(handler.Posts.Count!=0||result.Skipped!=1)throw new Exception("Fresh cap recheck failed");
      }
      var two=new FakeTransport();string status=TestStatus(TestLane(1)+","+TestLane(2));two.States.Enqueue(status);two.States.Enqueue(status);two.States.Enqueue(status);int pauses=0;
      using(var http=new HttpClient(two))using(var assist=new FlightAssist(http,false,delegate{pauses++;return Task.FromResult(0);})){
        var result=assist.ExecuteAsync(assist.InspectAsync(CancellationToken.None).Result,CancellationToken.None).Result;
        if(two.Posts.Count!=2||pauses!=1||result.Acknowledged!=2)throw new Exception("Sequential reviewed fixes failed");
        foreach(string post in two.Posts)if(!post.Contains("\"action\":\"fix\"")||post.Contains("cap"))throw new Exception("Unexpected recovery action");
      }
      var noToken=new FakeTransport{MissingToken=true};noToken.States.Enqueue(TestStatus(lane));
      using(var http=new HttpClient(noToken))using(var assist=new FlightAssist(http,false,delegate{return Task.FromResult(0);})){bool rejected=false;try{assist.ExecuteAsync(assist.InspectAsync(CancellationToken.None).Result,CancellationToken.None).GetAwaiter().GetResult();}catch(InvalidOperationException){rejected=true;}if(!rejected||noToken.Posts.Count!=0)throw new Exception("Missing token was not rejected");}
      var cancelled=new FakeTransport();cancelled.States.Enqueue(status);cancelled.States.Enqueue(status);
      using(var cancel=new CancellationTokenSource())using(var http=new HttpClient(cancelled))using(var assist=new FlightAssist(http,false,delegate(CancellationToken token){cancel.Cancel();token.ThrowIfCancellationRequested();return Task.FromResult(0);})){bool stopped=false;try{assist.ExecuteAsync(assist.InspectAsync(CancellationToken.None).Result,cancel.Token).GetAwaiter().GetResult();}catch(OperationCanceledException){stopped=true;}if(!stopped||cancelled.Posts.Count!=1)throw new Exception("Cancellation did not stop remaining commands");}
    }
  }
}
