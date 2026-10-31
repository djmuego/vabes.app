using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;

namespace VabesCompanion {
  public sealed class OwlAudioSettings {public Dictionary<string,string> Assignments;public string Theme;public bool? FlightSound;}
  public sealed class FlightSoundLeases {
    readonly Dictionary<string,DateTime> leases=new Dictionary<string,DateTime>();
    public static bool ValidClient(string value){return value!=null&&System.Text.RegularExpressions.Regex.IsMatch(value,@"^[A-Za-z0-9_.:-]{1,96}$");}
    public bool Set(string client,bool playing,int milliseconds,DateTime now){if(!ValidClient(client)||milliseconds<1000||milliseconds>8000)return false;Expire(now);if(!playing){leases.Remove(client);return true;}if(!leases.ContainsKey(client)&&leases.Count>=32)return false;leases[client]=now.AddMilliseconds(milliseconds);return true;}
    void Expire(DateTime now){foreach(string key in new List<string>(leases.Keys))if(leases[key]<=now)leases.Remove(key);}
    public bool Active(DateTime now){Expire(now);return leases.Count>0;}
    public void Clear(){leases.Clear();}
    public static bool ShouldLoop(bool nativeFlight,bool browserFlight,bool enabled,bool sound,double volume,bool hidden,bool closing,double notificationSeconds){return (nativeFlight||browserFlight)&&enabled&&sound&&volume>0&&!hidden&&!closing&&notificationSeconds<=0;}
    public static void SelfTest(){var leases=new FlightSoundLeases();var now=DateTime.UtcNow;if(!leases.Set("tab-1",true,1000,now)||!leases.Active(now)||leases.Active(now.AddMilliseconds(1001)))throw new Exception("Flight sound lease expiry failed");leases.Set("tab-1",true,8000,now);leases.Set("tab-2",true,8000,now);leases.Set("tab-1",false,1000,now);if(!leases.Active(now))throw new Exception("Flight sound multiple leases failed");leases.Clear();if(leases.Active(now)||leases.Set("../path",true,1000,now)||leases.Set("tab",true,8001,now))throw new Exception("Flight sound lease bounds failed");if(!ShouldLoop(true,false,true,true,.8,false,false,0)||ShouldLoop(false,false,true,true,.8,false,false,0)||ShouldLoop(true,false,false,true,.8,false,false,0)||ShouldLoop(true,false,true,false,.8,false,false,0)||ShouldLoop(true,false,true,true,.8,true,false,0)||ShouldLoop(true,false,true,true,.8,false,false,1))throw new Exception("Flight sound priority policy failed");}
  }
  // Private, explicit file imports only. Stock recordings are never overwritten.
  public sealed class CustomOwlSounds {
    const int MaxBytes=2*1024*1024;
    readonly string privateDir,stockDir;
    public CustomOwlSounds(string privateDir,string stockDir){this.privateDir=Path.GetFullPath(privateDir);this.stockDir=Path.GetFullPath(stockDir);}
    public static readonly string[] Roles={"event","attention","alert","success","flight"};
    public static bool ValidRole(string value){return Array.IndexOf(Roles,value)>=0;}
    public static bool ValidId(string value){if(value==null)return false;foreach(string role in Roles)if(value=="owl-"+role||value=="system-"+role)return true;return false;}
    static string Kind(string value){if(!ValidRole(value))throw new ArgumentException("Unknown sound kind.");return value;}
    string CustomPath(string kind){return Path.Combine(privateDir,Kind(kind)+".wav");}
    public string Resolve(string kind){string path=CustomPath(kind);return File.Exists(path)?path:Path.Combine(stockDir,Kind(kind)+".wav");}
    public string Resolve(string kind,string assignment){Kind(kind);if(assignment=="custom")return Resolve(kind);if(!ValidId(assignment))assignment="owl-"+kind;string library=Path.Combine(stockDir,"library",assignment+".wav");return File.Exists(library)?library:Path.Combine(stockDir,kind+".wav");}
    public Dictionary<string,bool> Flags(){var result=new Dictionary<string,bool>();foreach(string kind in Roles)result[kind]=File.Exists(CustomPath(kind));return result;}
    public object Catalog(){
      try{var raw=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(stockDir,"bank-catalog.json")));var entries=new List<object>();foreach(Dictionary<string,object> item in (System.Collections.IEnumerable)raw["entries"]){string id=Convert.ToString(item["id"]),role=Convert.ToString(item["role"]);if(ValidId(id)&&ValidRole(role))entries.Add(new{id=id,role=role,family=id.StartsWith("owl-")?"owl":"system",name=item["name"],file="library/"+id+".wav",loop=role=="flight",durationSeconds=item.ContainsKey("durationSeconds")?item["durationSeconds"]:null});}if(entries.Count==10)return new{roles=Roles,entries=entries};}catch{}
      var fallback=new List<object>();foreach(string family in new[]{"owl","system"})foreach(string role in Roles)fallback.Add(new{id=family+"-"+role,role=role,family=family,name=new{ru=family+" · "+role,en=family+" · "+role},file="library/"+family+"-"+role+".wav",loop=role=="flight"});return new{roles=Roles,entries=fallback};
    }
    public void Import(string kind,string selectedFile){
      string target=CustomPath(kind);var file=new FileInfo(selectedFile);
      if(!file.Exists||file.Length<44||file.Length>MaxBytes)throw new InvalidDataException("Use a PCM16 WAV file up to 2 MB and 10 seconds.");
      byte[] data=ValidateAndNormalize(File.ReadAllBytes(file.FullName));
      Directory.CreateDirectory(privateDir);string temporary=target+"."+Guid.NewGuid().ToString("N")+".tmp";
      try{File.WriteAllBytes(temporary,data);if(File.Exists(target))File.Replace(temporary,target,null);else File.Move(temporary,target);}
      finally{if(File.Exists(temporary))File.Delete(temporary);}
    }
    public void Reset(string kind){string path=CustomPath(kind);if(File.Exists(path))File.Delete(path);}
    public static byte[] ValidateAndNormalize(byte[] wave){
      if(wave==null||wave.Length<44||wave.Length>MaxBytes)throw new InvalidDataException("Invalid WAV size.");
      if(Encoding.ASCII.GetString(wave,0,4)!="RIFF"||Encoding.ASCII.GetString(wave,8,4)!="WAVE")throw new InvalidDataException("A WAV recording is required.");
      long end=8L+BitConverter.ToUInt32(wave,4);if(end>wave.Length||end<44)throw new InvalidDataException("Truncated WAV file.");
      int format=0,channels=0,rate=0,align=0,bits=0,dataOffset=-1,dataSize=0;uint byteRate=0;bool hasFormat=false;
      for(long at=12;at+8<=end;){
        string id=Encoding.ASCII.GetString(wave,(int)at,4);long size=BitConverter.ToUInt32(wave,(int)at+4),start=at+8;
        if(start+size>end)throw new InvalidDataException("Truncated WAV chunk.");
        if(id=="fmt "){
          if(hasFormat||size<16)throw new InvalidDataException("Invalid WAV format chunk.");hasFormat=true;
          format=BitConverter.ToUInt16(wave,(int)start);channels=BitConverter.ToUInt16(wave,(int)start+2);rate=BitConverter.ToInt32(wave,(int)start+4);byteRate=BitConverter.ToUInt32(wave,(int)start+8);align=BitConverter.ToUInt16(wave,(int)start+12);bits=BitConverter.ToUInt16(wave,(int)start+14);
        } else if(id=="data"){
          if(dataOffset>=0)throw new InvalidDataException("Multiple WAV data chunks are unsupported.");dataOffset=(int)start;dataSize=(int)size;
        }
        at=start+size+(size%2);
      }
      if(!hasFormat||format!=1||bits!=16||(channels!=1&&channels!=2)||rate<8000||rate>96000||align!=channels*2||byteRate!=(uint)(rate*align))throw new InvalidDataException("Use mono or stereo PCM16 WAV at 8–96 kHz.");
      if(dataOffset<0||dataSize<align||dataSize%align!=0||dataSize/(double)(rate*align)>10)throw new InvalidDataException("Use a recording no longer than 10 seconds.");
      int frames=dataSize/align,fade=Math.Min((int)(rate*.008),frames/2),peak=0;
      for(int at=dataOffset;at<dataOffset+dataSize;at+=2)peak=Math.Max(peak,Math.Abs((int)BitConverter.ToInt16(wave,at)));
      // Attenuate loud imports; never amplify quiet recordings or change system volume.
      double gain=peak>19660?19660.0/peak:1;
      using(var stream=new MemoryStream())using(var writer=new BinaryWriter(stream)){
        writer.Write(Encoding.ASCII.GetBytes("RIFF"));writer.Write(36+dataSize);writer.Write(Encoding.ASCII.GetBytes("WAVEfmt "));writer.Write(16);writer.Write((short)1);writer.Write((short)channels);writer.Write(rate);writer.Write(rate*align);writer.Write((short)align);writer.Write((short)16);writer.Write(Encoding.ASCII.GetBytes("data"));writer.Write(dataSize);
        for(int frame=0;frame<frames;frame++){
          double envelope=fade==0?1:Math.Min(1,Math.Min(frame/(double)fade,(frames-1-frame)/(double)fade));
          for(int channel=0;channel<channels;channel++){int at=dataOffset+frame*align+channel*2;writer.Write((short)Math.Round(BitConverter.ToInt16(wave,at)*gain*envelope));}
        }
        writer.Flush();return stream.ToArray();
      }
    }
    public static void SelfTest(){
      byte[] wave;
      using(var stream=new MemoryStream())using(var writer=new BinaryWriter(stream)){
        int count=800;writer.Write(Encoding.ASCII.GetBytes("RIFF"));writer.Write(36+count*2);writer.Write(Encoding.ASCII.GetBytes("WAVEfmt "));writer.Write(16);writer.Write((short)1);writer.Write((short)1);writer.Write(8000);writer.Write(16000);writer.Write((short)2);writer.Write((short)16);writer.Write(Encoding.ASCII.GetBytes("data"));writer.Write(count*2);for(int i=0;i<count;i++)writer.Write((short)(i%2==0?30000:-30000));writer.Flush();wave=stream.ToArray();
      }
      byte[] result=ValidateAndNormalize(wave);if(result.Length!=wave.Length||BitConverter.ToInt16(result,44)!=0||Math.Abs((int)BitConverter.ToInt16(result,44+400*2))>19660)throw new Exception("Custom WAV normalization failed.");
      foreach(int offset in new[]{0,8,20,22,24,32,34}){byte[] bad=(byte[])wave.Clone();bad[offset]=0xff;bool rejected=false;try{ValidateAndNormalize(bad);}catch(InvalidDataException){rejected=true;}if(!rejected)throw new Exception("Malformed WAV accepted.");}
      byte[] truncated=new byte[wave.Length-1];Array.Copy(wave,truncated,truncated.Length);bool incomplete=false;try{ValidateAndNormalize(truncated);}catch(InvalidDataException){incomplete=true;}if(!incomplete)throw new Exception("Truncated WAV accepted.");
      foreach(string role in Roles)if(!ValidRole(role)||!ValidId("owl-"+role)||!ValidId("system-"+role))throw new Exception("Five-role sound bank failed");if(ValidRole("../event")||ValidId("library/alert.wav")||ValidId("custom"))throw new Exception("Sound bank path guard failed");FlightSoundLeases.SelfTest();
    }
  }
}
