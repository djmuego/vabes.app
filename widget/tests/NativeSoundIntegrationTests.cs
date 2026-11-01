using System;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using VabesCompanion;

public static class NativeSoundIntegrationTests {
  static int assertions;
  static void Check(bool value,string message){assertions++;if(!value)throw new Exception(message);}
  static Dictionary<string,object> Map(string key,object value){return new Dictionary<string,object>{{key,value}};}
  public static string Run(){
    assertions=0;var now=new DateTime(2026,11,1,0,0,0,DateTimeKind.Utc);int stops=0;var until=now.AddSeconds(6.6);int priority=3;bool pair=true;
    OwlNativeAudioPolicy.ResetForProfileUpdate(false,delegate{stops++;},ref until,ref priority,ref pair);Check(stops==0&&until==now.AddSeconds(6.6)&&priority==3&&pair,"Unrelated settings reset one-shot");
    OwlNativeAudioPolicy.ResetForProfileUpdate(true,delegate{stops++;},ref until,ref priority,ref pair);Check(stops==1&&until==DateTime.MinValue&&priority==0&&!pair,"Explicit role/idle profile failed to stop and reset one-shot");
    until=now.AddSeconds(2);priority=1;pair=true;bool threw=false;try{OwlNativeAudioPolicy.ResetForProfileUpdate(true,delegate{throw new InvalidOperationException("fake player failure");},ref until,ref priority,ref pair);}catch(InvalidOperationException){threw=true;}Check(threw&&until==DateTime.MinValue&&priority==0&&!pair,"Player failure kept stale timing/priority");
    var enabledOnly=Map("idleSound",Map("enabled",true));Check(OwlBridge.ValidAudioProfileUpdateShape(enabledOnly),"Bridge rejected valid partial enabled syntax");
    var current=OwlAudioProfile.Defaults();current.IdleSound.ClipId="bird-known-01";OwlAudioProfile next;Func<string,bool> known=id=>id=="bird-known-01"||id=="owl-event";
    Check(OwlAudioProfile.Parse(enabledOnly,current,out next,known)&&next.IdleSound.Enabled&&next.IdleSound.ClipId=="bird-known-01","Current selection not used for partial enable");Check(!current.IdleSound.Enabled,"Partial enable mutated current before apply");
    Check(!OwlAudioProfile.Parse(enabledOnly,OwlAudioProfile.Defaults(),out next,known),"Actual empty selection bypassed authoritative validation");
    Check(OwlBridge.ValidAudioProfileUpdateShape(Map("idleSound",Map("clipId","bird-unknown-01"))),"Shape check became real catalog lookup");Check(!OwlAudioProfile.Parse(Map("idleSound",Map("clipId","bird-unknown-01")),current,out next,known),"Unknown membership reached current profile");
    foreach(var bad in new[]{Map("other",true),Map("roleVolumes",Map("unknown",.3)),Map("roleVolumes",Map("event",double.NaN)),Map("roleVolumes",Map("event",1.1)),Map("idleSound",Map("enabled","true")),Map("idleSound",Map("volume",.26)),Map("idleSound",Map("intervalSeconds",59)),Map("idleSound",Map("intervalSeconds",900.5)),Map("idleSound",Map("clipId","custom")),Map("idleSound",Map("clipId","../outside")),Map("idleSound",new Dictionary<string,object>()),new Dictionary<string,object>()})Check(!OwlBridge.ValidAudioProfileUpdateShape(bad),"Bridge bad-shape guard regressed");
    Check(!OwlNativeAudioPolicy.IdleDue(now.AddSeconds(179.99),now,180),"Idle due too early");Check(OwlNativeAudioPolicy.IdleDue(now.AddSeconds(180),now,180),"Idle exact boundary missed");Check(!OwlNativeAudioPolicy.IdleDue(now.AddSeconds(-1),now,180),"Clock rollback caused catch-up");Check(!OwlNativeAudioPolicy.IdleDue(now.AddHours(2),now,59)&&!OwlNativeAudioPolicy.IdleDue(now.AddHours(2),now,901),"Invalid interval accepted");
    var profile=OwlAudioProfile.Defaults();profile.IdleSound.Enabled=true;profile.IdleSound.ClipId="bird-known-01";int resolutions=0;Func<string,string> resolve=id=>{resolutions++;return @"C:\fixture\sounds\gallery\"+id+".wav";};
    for(int second=0;second<180;second++)Check(OwlNativeAudioPolicy.ResolveDueIdleClip(profile,now.AddSeconds(second),now,resolve)==null,"Pre-interval idle resolved catalog");Check(resolutions==0,"One-second ticks read catalog before interval");
    Check(OwlNativeAudioPolicy.ResolveDueIdleClip(profile,now.AddSeconds(180),now,resolve)==@"C:\fixture\sounds\gallery\bird-known-01.wav"&&resolutions==1,"Due playback did not resolve once");
    var last=now.AddSeconds(180);for(int second=181;second<360;second++)Check(OwlNativeAudioPolicy.ResolveDueIdleClip(profile,now.AddSeconds(second),last,resolve)==null,"Interval reset caused immediate follow-up scan");Check(resolutions==1,"Repeated ticks rescanned gallery");
    Check(OwlNativeAudioPolicy.ResolveDueIdleClip(profile,now.AddSeconds(360),last,id=>@"C:\fixture\sounds\library\owl-event.wav")==null,"Deleted/unlisted clip played fallback event during idle");Check(OwlNativeAudioPolicy.ResolveDueIdleClip(profile,now.AddSeconds(360),last,id=>null)==null,"Missing clip not skipped");Check(OwlNativeAudioPolicy.ResolveDueIdleClip(profile,now.AddSeconds(360),last,id=>{throw new System.IO.IOException("fake missing file");})==null,"Catalog failure escaped idle policy");
    profile.IdleSound.ClipId="../outside";Check(OwlNativeAudioPolicy.ResolveDueIdleClip(profile,now.AddSeconds(360),last,resolve)==null&&resolutions==1,"Unsafe ID reached resolver");profile.IdleSound.ClipId="bird-known-01";profile.IdleSound.Enabled=false;Check(OwlNativeAudioPolicy.ResolveDueIdleClip(profile,now.AddSeconds(360),last,resolve)==null&&resolutions==1,"Disabled idle reached resolver");
    var legacy=new JavaScriptSerializer().Deserialize<Preferences>("{\"Sound\":false,\"Volume\":0.3}");Check(legacy.AudioProfile!=null&&OwlAudioProfile.Validate(legacy.AudioProfile)&&!legacy.AudioProfile.IdleSound.Enabled&&!legacy.Sound&&legacy.Volume==.3,"Legacy preferences lost mute or quiet defaults");
    OwlBridge.SelfTest();
    return "PASS: "+assertions+" native sound integration assertions; explicit profile one-shot stop/state reset, strict partial-current profile handling, zero catalog calls for pre-interval ticks, due-only exact-ID resolve/fallback rejection, legacy defaults and pure bridge self-tests. No EXE/widget/player/bridge server executed.";
  }
}
