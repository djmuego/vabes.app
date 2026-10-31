using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace VabesCompanion {
  // Private, explicit file imports only. Stock recordings are never overwritten.
  public sealed class CustomOwlSounds {
    const int MaxBytes=2*1024*1024;
    readonly string privateDir,stockDir;
    public CustomOwlSounds(string privateDir,string stockDir){this.privateDir=Path.GetFullPath(privateDir);this.stockDir=Path.GetFullPath(stockDir);}
    static string Kind(string value){if(value!="event"&&value!="attention"&&value!="alert")throw new ArgumentException("Unknown sound kind.");return value;}
    string CustomPath(string kind){return Path.Combine(privateDir,Kind(kind)+".wav");}
    public string Resolve(string kind){string path=CustomPath(kind);return File.Exists(path)?path:Path.Combine(stockDir,Kind(kind)+".wav");}
    public Dictionary<string,bool> Flags(){var result=new Dictionary<string,bool>();foreach(string kind in new[]{"event","attention","alert"})result[kind]=File.Exists(CustomPath(kind));return result;}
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
      double gain=peak>8192?8192.0/peak:1;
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
      byte[] result=ValidateAndNormalize(wave);if(result.Length!=wave.Length||BitConverter.ToInt16(result,44)!=0||Math.Abs((int)BitConverter.ToInt16(result,44+400*2))>8192)throw new Exception("Custom WAV normalization failed.");
      foreach(int offset in new[]{0,8,20,22,24,32,34}){byte[] bad=(byte[])wave.Clone();bad[offset]=0xff;bool rejected=false;try{ValidateAndNormalize(bad);}catch(InvalidDataException){rejected=true;}if(!rejected)throw new Exception("Malformed WAV accepted.");}
      byte[] truncated=new byte[wave.Length-1];Array.Copy(wave,truncated,truncated.Length);bool incomplete=false;try{ValidateAndNormalize(truncated);}catch(InvalidDataException){incomplete=true;}if(!incomplete)throw new Exception("Truncated WAV accepted.");
    }
  }
}
