using System;
using System.Collections.Generic;

namespace VabesCompanion {
  public sealed class OwlIdleSoundSettings {
    public bool Enabled=false;
    public string ClipId=null;
    public double Volume=.08;
    public int IntervalSeconds=180;
  }

  // Configuration and policy only: no files, timers, UI, network, or playback.
  public sealed class OwlAudioProfile {
    public Dictionary<string,double> RoleVolumes;
    public OwlIdleSoundSettings IdleSound;

    public OwlAudioProfile(){RoleVolumes=new Dictionary<string,double>(StringComparer.Ordinal);foreach(string role in CustomOwlSounds.Roles)RoleVolumes[role]=1;IdleSound=new OwlIdleSoundSettings();}
    public static OwlAudioProfile Defaults(){return new OwlAudioProfile();}
    static bool Finite(double value){return !double.IsNaN(value)&&!double.IsInfinity(value);}
    static bool Numeric(object value,out double number){number=0;if(!(value is int||value is long||value is double||value is decimal||value is float||value is short||value is byte))return false;try{number=Convert.ToDouble(value);return Finite(number);}catch{return false;}}
    static bool KnownClip(string id,Func<string,bool> knownClip){
      if(id==null||id=="custom"||!CustomOwlSounds.ValidId(id))return false;
      if(knownClip!=null){try{return knownClip(id);}catch{return false;}}
      // A pure helper cannot discover files. Extra gallery IDs require an injected validated allowlist.
      foreach(string role in CustomOwlSounds.Roles)if(id=="owl-"+role||id=="system-"+role)return true;
      return false;
    }
    public static bool Validate(OwlAudioProfile profile,Func<string,bool> knownClip=null){
      if(profile==null||profile.RoleVolumes==null||profile.RoleVolumes.Count!=CustomOwlSounds.Roles.Length||profile.IdleSound==null)return false;
      foreach(string role in CustomOwlSounds.Roles){double volume;if(!profile.RoleVolumes.TryGetValue(role,out volume)||!Finite(volume)||volume<0||volume>1)return false;}
      var idle=profile.IdleSound;if(!Finite(idle.Volume)||idle.Volume<0||idle.Volume>.25||idle.IntervalSeconds<60||idle.IntervalSeconds>900)return false;
      if(idle.ClipId!=null&&!KnownClip(idle.ClipId,knownClip))return false;
      return !idle.Enabled||idle.ClipId!=null;
    }
    static OwlAudioProfile Copy(OwlAudioProfile profile){
      var next=new OwlAudioProfile();next.RoleVolumes=new Dictionary<string,double>(profile.RoleVolumes,StringComparer.Ordinal);
      next.IdleSound=new OwlIdleSoundSettings{Enabled=profile.IdleSound.Enabled,ClipId=profile.IdleSound.ClipId,Volume=profile.IdleSound.Volume,IntervalSeconds=profile.IdleSound.IntervalSeconds};return next;
    }
    // Only these two audio update keys belong here; the bridge separates other settings before calling.
    public static bool Parse(Dictionary<string,object> update,OwlAudioProfile current,out OwlAudioProfile result,Func<string,bool> knownClip=null){
      result=null;if(update==null||update.Count==0||update.Count>2)return false;
      foreach(string key in update.Keys)if(key!="roleVolumes"&&key!="idleSound")return false;
      current=current??Defaults();if(!Validate(current,knownClip))return false;
      var next=Copy(current);object raw;
      if(update.TryGetValue("roleVolumes",out raw)){
        var roles=raw as Dictionary<string,object>;if(roles==null||roles.Count==0||roles.Count>CustomOwlSounds.Roles.Length)return false;
        foreach(var item in roles){double volume;if(!CustomOwlSounds.ValidRole(item.Key)||!Numeric(item.Value,out volume)||volume<0||volume>1)return false;next.RoleVolumes[item.Key]=volume;}
      }
      if(update.TryGetValue("idleSound",out raw)){
        var idle=raw as Dictionary<string,object>;if(idle==null||idle.Count==0||idle.Count>4)return false;
        foreach(var item in idle){
          if(item.Key=="enabled"){if(!(item.Value is bool))return false;next.IdleSound.Enabled=(bool)item.Value;}
          else if(item.Key=="clipId"){if(item.Value!=null&&(!(item.Value is string)||!KnownClip((string)item.Value,knownClip)))return false;next.IdleSound.ClipId=(string)item.Value;}
          else if(item.Key=="volume"){double volume;if(!Numeric(item.Value,out volume)||volume<0||volume>.25)return false;next.IdleSound.Volume=volume;}
          else if(item.Key=="intervalSeconds"){double seconds;if(!Numeric(item.Value,out seconds)||seconds<60||seconds>900||Math.Truncate(seconds)!=seconds)return false;next.IdleSound.IntervalSeconds=(int)seconds;}
          else return false;
        }
      }
      if(!Validate(next,knownClip))return false;result=next;return true;
    }
    public double EffectiveGain(double masterVolume,string role){
      double roleVolume;if(!Finite(masterVolume)||masterVolume<0||masterVolume>1||!CustomOwlSounds.ValidRole(role)||RoleVolumes==null||!RoleVolumes.TryGetValue(role,out roleVolume)||!Finite(roleVolume)||roleVolume<0||roleVolume>1)return 0;
      return masterVolume*roleVolume;
    }
    public double EffectiveIdleGain(double masterVolume){
      return Finite(masterVolume)&&masterVolume>=0&&masterVolume<=1&&IdleSound!=null&&Finite(IdleSound.Volume)&&IdleSound.Volume>=0&&IdleSound.Volume<=.25?masterVolume*IdleSound.Volume:0;
    }
    public static bool IsAudioOwner(bool nativeConnected,bool nativeCaller){return nativeConnected?nativeCaller:!nativeCaller;}
    // Docked means the visible dashboard owns the mascot; a manually hidden mascot passes false for both flags.
    // Caller schedules a single bounded one-shot after IntervalSeconds, without catching up missed idle sounds.
    public static bool ShouldIdle(OwlAudioProfile profile,bool masterEnabled,double masterVolume,bool nativeConnected,bool nativeCaller,bool visible,bool docked,bool closing,bool testing,bool busy,bool connected,string mood,bool waiting,bool flight,bool notification,Func<string,bool> knownClip=null){
      return Validate(profile,knownClip)&&profile.IdleSound.Enabled&&masterEnabled&&profile.EffectiveIdleGain(masterVolume)>0&&IsAudioOwner(nativeConnected,nativeCaller)&&(visible||docked)&&!closing&&!testing&&!busy&&connected&&!waiting&&!flight&&!notification&&(mood=="calm"||mood=="resting"||mood=="bored");
    }
  }
}
