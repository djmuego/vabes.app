using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Web.Script.Serialization;
using VabesCompanion;

public static class OwlAudioProfileTests {
  static int assertions;
  static readonly HashSet<string> Known=new HashSet<string>(StringComparer.Ordinal){"bird-test-01"};
  static OwlAudioProfile active;
  static void Check(bool condition,string message){assertions++;if(!condition)throw new Exception(message);}
  static Dictionary<string,object> Map(string key,object value){return new Dictionary<string,object>{{key,value}};}
  static bool Parse(Dictionary<string,object> update,OwlAudioProfile current,out OwlAudioProfile next){return OwlAudioProfile.Parse(update,current,out next,Known.Contains);}
  static bool Policy(bool master=true,double volume=.8,bool nativeUp=true,bool nativeCaller=true,bool visible=true,bool docked=false,bool closing=false,bool testing=false,bool busy=false,bool connected=true,string mood="calm",bool waiting=false,bool flight=false,bool notification=false){return OwlAudioProfile.ShouldIdle(active,master,volume,nativeUp,nativeCaller,visible,docked,closing,testing,busy,connected,mood,waiting,flight,notification,Known.Contains);}
  public static int Main(){try{
    foreach(string role in CustomOwlSounds.Roles){Known.Add("owl-"+role);Known.Add("system-"+role);}
    var defaults=OwlAudioProfile.Defaults();Check(OwlAudioProfile.Validate(defaults),"Defaults invalid");Check(defaults.RoleVolumes.Count==5,"Role count changed");foreach(string role in CustomOwlSounds.Roles)Check(defaults.RoleVolumes[role]==1,"Role default changed: "+role);Check(!defaults.IdleSound.Enabled&&defaults.IdleSound.ClipId==null&&defaults.IdleSound.Volume==.08&&defaults.IdleSound.IntervalSeconds==180,"Idle defaults not quiet opt-in");
    OwlAudioProfile next;
    Check(Parse(Map("roleVolumes",new Dictionary<string,object>{{"event",.4},{"attention",1},{"flight",0}}),defaults,out next),"Valid partial roles rejected");Check(next!=defaults&&next.RoleVolumes!=defaults.RoleVolumes&&next.IdleSound!=defaults.IdleSound,"Parse did not copy");Check(defaults.RoleVolumes["event"]==1&&next.RoleVolumes["event"]==.4&&next.RoleVolumes["success"]==1,"Partial roles changed other state");Check(Math.Abs(next.EffectiveGain(.5,"event")-.2)<.000001&&next.EffectiveGain(.5,"flight")==0,"Role gain incorrect");
    foreach(double bad in new[]{double.NaN,double.PositiveInfinity,double.NegativeInfinity,-.1,1.1}){Check(next.EffectiveGain(bad,"event")==0,"Invalid master gain allowed");Check(next.EffectiveIdleGain(bad)==0,"Invalid idle master allowed");}
    Check(next.EffectiveGain(.5,"unknown")==0,"Unknown role gained audio");
    foreach(object bad in new object[]{-.01,1.01,double.NaN,double.PositiveInfinity,double.NegativeInfinity,"0.5",true,null,new object()}){OwlAudioProfile rejected;Check(!Parse(Map("roleVolumes",Map("event",bad)),defaults,out rejected)&&rejected==null,"Invalid role volume accepted");Check(defaults.RoleVolumes["event"]==1,"Rejected update mutated current");}
    Check(!Parse(Map("roleVolumes",Map("idle",.1)),defaults,out next),"Sixth role accepted");Check(!Parse(Map("roleVolumes",new Dictionary<string,object>()),defaults,out next),"Empty role update accepted");Check(!Parse(Map("volume",.5),defaults,out next),"Foreign bridge key accepted");Check(!Parse(new Dictionary<string,object>(),defaults,out next),"Empty update accepted");Check(!Parse(null,defaults,out next),"Null update accepted");
    Check(!Parse(Map("idleSound",Map("enabled",true)),defaults,out next),"Idle enabled without selection");
    Check(Parse(Map("idleSound",new Dictionary<string,object>{{"clipId","bird-test-01"},{"volume",.12},{"intervalSeconds",60}}),defaults,out next),"Valid disabled idle configuration rejected");Check(!next.IdleSound.Enabled&&!defaults.IdleSound.Enabled&&defaults.IdleSound.ClipId==null,"Selection enabled or mutated idle");
    Check(Parse(Map("idleSound",Map("enabled",true)),next,out active),"Explicit idle opt-in rejected");Check(Math.Abs(active.EffectiveIdleGain(.5)-.06)<.000001,"Idle effective gain incorrect");
    Check(!OwlAudioProfile.Validate(active),"Unknown gallery implicitly trusted without membership");Check(OwlAudioProfile.Validate(active,Known.Contains),"Known gallery rejected");
    foreach(string bad in new[]{"custom","bird-unknown-99","../event","file:///private.wav","","bird-test-01\n"})Check(!Parse(Map("idleSound",Map("clipId",bad)),active,out next),"Invalid or unlisted idle clip accepted: "+bad);
    foreach(object bad in new object[]{-.01,.251,double.NaN,double.PositiveInfinity,"0.08",true,null})Check(!Parse(Map("idleSound",Map("volume",bad)),active,out next),"Invalid idle volume accepted");
    foreach(object bad in new object[]{59,901,180.5,double.NaN,double.PositiveInfinity,"180",true,null})Check(!Parse(Map("idleSound",Map("intervalSeconds",bad)),active,out next),"Invalid interval accepted");
    Check(Parse(Map("idleSound",new Dictionary<string,object>{{"volume",.25},{"intervalSeconds",900}}),active,out next),"Upper idle bounds rejected");Check(Parse(Map("idleSound",new Dictionary<string,object>{{"volume",0},{"intervalSeconds",60}}),active,out next),"Lower idle bounds rejected");
    Check(!Parse(Map("idleSound",Map("enabled","true")),active,out next),"String enabled accepted");Check(!Parse(Map("idleSound",Map("unknown",true)),active,out next),"Unknown idle property accepted");Check(!Parse(Map("idleSound",new Dictionary<string,object>()),active,out next),"Empty idle update accepted");
    Check(!Parse(new Dictionary<string,object>{{"roleVolumes",Map("event",.2)},{"idleSound",Map("volume",.9)}},active,out next),"Partially invalid update accepted");Check(active.RoleVolumes["event"]==1&&active.IdleSound.Volume==.12,"Partial rejection mutated input");
    Check(Parse(Map("idleSound",new Dictionary<string,object>{{"enabled",false},{"clipId",null}}),active,out next)&&!next.IdleSound.Enabled&&next.IdleSound.ClipId==null,"Explicit idle clear rejected");Check(active.IdleSound.Enabled,"Clearing copy mutated active profile");
    var json=new JavaScriptSerializer();var roundtrip=json.Deserialize<OwlAudioProfile>(json.Serialize(active));Check(OwlAudioProfile.Validate(roundtrip,Known.Contains)&&roundtrip.IdleSound.Enabled&&roundtrip.IdleSound.ClipId=="bird-test-01","Public fields failed preferences roundtrip");
    var invalid=OwlAudioProfile.Defaults();invalid.RoleVolumes["event"]=double.NaN;Check(!Parse(Map("idleSound",Map("clipId","owl-event")),invalid,out next),"Invalid current profile accepted");
    Check(Parse(Map("roleVolumes",Map("event",.6)),null,out next)&&next.RoleVolumes["event"]==.6,"Null current did not use defaults");
    Check(Policy(),"Eligible native idle suppressed");Check(Policy(visible:false,docked:true),"Visible docked dashboard suppressed");Check(!Policy(visible:false,docked:false),"Hidden mascot played idle");Check(!Policy(master:false),"Master mute bypassed");Check(!Policy(volume:0),"Master zero bypassed");Check(!Policy(volume:double.NaN),"Invalid master bypassed");Check(!Policy(closing:true)&&!Policy(testing:true)&&!Policy(busy:true)&&!Policy(connected:false),"Inactive/busy policy bypassed");Check(!Policy(waiting:true)&&!Policy(flight:true)&&!Policy(notification:true),"Important audio priority bypassed");
    foreach(string mood in new[]{"calm","resting","bored"})Check(Policy(mood:mood),"Quiet mood suppressed: "+mood);
    foreach(string mood in new[]{"working","attention","alert","thinking","happy","offline","unknown",null})Check(!Policy(mood:mood),"Non-idle mood allowed: "+mood);
    Check(!Policy(nativeUp:true,nativeCaller:false),"Browser duplicated connected native idle");Check(Policy(nativeUp:false,nativeCaller:false),"Browser fallback did not own idle");Check(!Policy(nativeUp:false,nativeCaller:true),"Absent native falsely owned idle");Check(OwlAudioProfile.IsAudioOwner(true,true)&&!OwlAudioProfile.IsAudioOwner(true,false)&&OwlAudioProfile.IsAudioOwner(false,false)&&!OwlAudioProfile.IsAudioOwner(false,true),"Owner matrix incorrect");
    var saved=active;active=defaults;Check(!Policy(),"Defaults auto-enabled idle");active=saved;
    // Read actual processed assets; never instantiate the widget or start a player/bridge.
    string stock=Path.GetFullPath(Path.Combine(Environment.CurrentDirectory,"widget","sounds"));var sounds=new CustomOwlSounds(Path.Combine(Environment.CurrentDirectory,".tmp","owl-audio-profile-tests","custom"),stock);
    var raw=json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(stock,"gallery-catalog.json")));var ids=new HashSet<string>(StringComparer.Ordinal);foreach(Dictionary<string,object> entry in (IEnumerable)raw["entries"])ids.Add((string)entry["id"]);
    var catalog=json.Deserialize<Dictionary<string,object>>(json.Serialize(sounds.Catalog()));var available=new HashSet<string>(StringComparer.Ordinal);int core=0;foreach(Dictionary<string,object> entry in (IEnumerable)catalog["entries"]){string id=(string)entry["id"];if(id.StartsWith("bird-",StringComparison.Ordinal))available.Add(id);else core++;}
    Check(core==10,"Real core bank changed");Check(ids.Count==457,"Expected current 457-clip gallery");Check(available.SetEquals(ids),"Some real gallery clips were rejected by native validation");
    foreach(string id in ids){string resolved=sounds.Resolve("event",id);Check(resolved==Path.Combine(stock,"gallery",id+".wav")&&File.Exists(resolved),"Real gallery Resolve failed: "+id);Check(OwlAudioProfile.Parse(Map("idleSound",Map("clipId",id)),defaults,out next,available.Contains),"Real validated idle assignment failed: "+id);}
    Console.WriteLine("PASS: "+assertions+" assertions; defaults/copy-only strict parsing/finite gains/public serialization/idle opt-in/priority/single owner; actual 457 gallery clips + 10 core sounds all validated and resolved. No playback, UI, bridge, native widget or loops.");return 0;
  }catch(Exception error){Console.Error.WriteLine(error);return 1;}}
}
