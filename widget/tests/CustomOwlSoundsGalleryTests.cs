using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;
using VabesCompanion;

public static class CustomOwlSoundsGalleryTests {
  static readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=2*1024*1024};
  static string root,stock,gallery;
  static int assertions;
  static void Check(bool condition,string message){assertions++;if(!condition)throw new Exception(message);}
  static byte[] Wave(){using(var output=new MemoryStream())using(var writer=new BinaryWriter(output)){const int frames=4000;writer.Write(Encoding.ASCII.GetBytes("RIFF"));writer.Write(36+frames*2);writer.Write(Encoding.ASCII.GetBytes("WAVEfmt "));writer.Write(16);writer.Write((short)1);writer.Write((short)1);writer.Write(8000);writer.Write(16000);writer.Write((short)2);writer.Write((short)16);writer.Write(Encoding.ASCII.GetBytes("data"));writer.Write(frames*2);for(int i=0;i<frames;i++)writer.Write((short)(i%2==0?1000:-1000));return output.ToArray();}}
  static Dictionary<string,object> Entry(string id){
    File.WriteAllBytes(Path.Combine(gallery,id+".wav"),Wave());
    return new Dictionary<string,object>{{"id",id},{"family","bird"},{"role","event"},{"roles",new string[]{"event","attention","alert","success","flight"}},{"name",new Dictionary<string,object>{{"ru","Сипуха · зов"},{"en","Barn owl · call"}}},{"species",new Dictionary<string,object>{{"ru","Сипуха"},{"en","Barn owl"},{"latin","Tyto alba"}}},{"file","gallery/"+id+".wav"},{"loop",false},{"durationSeconds",.5},{"peak",.04},{"rms",.02},{"source",new Dictionary<string,object>{{"startSeconds",1.0},{"endSeconds",1.5},{"speciesTitleVerified",true}}},{"tags",new string[]{"quiet","idle"}}};
  }
  static void Save(params object[] entries){File.WriteAllText(Path.Combine(stock,"gallery-catalog.json"),Json.Serialize(new{version=1,entries=entries}),new UTF8Encoding(false));}
  static List<Dictionary<string,object>> Catalog(CustomOwlSounds sounds){var value=Json.Deserialize<Dictionary<string,object>>(Json.Serialize(sounds.Catalog()));var result=new List<Dictionary<string,object>>();foreach(Dictionary<string,object> item in (IEnumerable)value["entries"])result.Add(item);return result;}
  static int Birds(CustomOwlSounds sounds){int count=0;foreach(var item in Catalog(sounds))if(Convert.ToString(item["family"])=="bird")count++;return count;}
  static void Invalid(CustomOwlSounds sounds,string id,Action<Dictionary<string,object>> mutate){var item=Entry(id);mutate(item);Save(item);Check(Birds(sounds)==0,"Malformed gallery entry accepted: "+id);Check(sounds.Resolve("event",id)==Path.Combine(stock,"library","owl-event.wav"),"Invalid gallery did not fall back: "+id);}
  public static int Main(){
    try{
      root=Path.GetFullPath(Path.Combine(Environment.CurrentDirectory,".tmp","owl-gallery-tests",Guid.NewGuid().ToString("N")));stock=Path.Combine(root,"sounds");gallery=Path.Combine(stock,"gallery");Directory.CreateDirectory(gallery);Directory.CreateDirectory(Path.Combine(stock,"library"));
      foreach(string role in CustomOwlSounds.Roles){File.WriteAllBytes(Path.Combine(stock,role+".wav"),Wave());foreach(string family in new[]{"owl","system"})File.WriteAllBytes(Path.Combine(stock,"library",family+"-"+role+".wav"),Wave());}
      var sounds=new CustomOwlSounds(Path.Combine(root,"private"),stock);
      Check(Catalog(sounds).Count==10,"Absent gallery changed the old ten defaults");
      var valid=Entry("bird-barn-owl-01");Save(valid);Check(Catalog(sounds).Count==11,"Valid gallery did not merge");
      foreach(string role in CustomOwlSounds.Roles)Check(sounds.Resolve(role,"bird-barn-owl-01")==Path.Combine(gallery,"bird-barn-owl-01.wav"),"Gallery assignment unavailable for "+role);
      var merged=Catalog(sounds);var bird=merged.Find(item=>Convert.ToString(item["id"])=="bird-barn-owl-01");Check(bird!=null&&bird.ContainsKey("roles")&&bird.ContainsKey("species")&&bird.ContainsKey("source")&&bird.ContainsKey("tags"),"Gallery metadata lost");
      Save(valid,valid);Check(Birds(sounds)==1,"Duplicate gallery IDs duplicated catalog");
      Check(CustomOwlSounds.ValidId("bird-"+new string('a',72)+"-01"),"80-character ID rejected");Check(!CustomOwlSounds.ValidId("bird-"+new string('a',73)+"-01"),"81-character ID accepted");
      foreach(string id in new[]{"../event","bird-barn-owl-1","bird-Barn-01","bird-owl-01.wav","bird-owl/01","bird-owl-01\n","file:///bird-owl-01","custom"})Check(!CustomOwlSounds.ValidId(id),"Unsafe ID accepted: "+id);
      Check(CustomOwlSounds.ValidId("bird-absent-99"),"Safe syntax rejected");Check(sounds.Resolve("alert","bird-absent-99")==Path.Combine(stock,"library","owl-alert.wav"),"Unlisted ID loaded a guessed path");
      File.WriteAllBytes(Path.Combine(gallery,"bird-absent-99.wav"),Wave());Check(sounds.Resolve("alert","bird-absent-99")==Path.Combine(stock,"library","owl-alert.wav"),"Existing but unlisted WAV accepted");
      Invalid(sounds,"bird-wrong-file-01",item=>item["file"]="gallery/../library/owl-event.wav");
      Invalid(sounds,"bird-other-file-01",item=>item["file"]="gallery/bird-barn-owl-01.wav");
      Invalid(sounds,"bird-absolute-01",item=>item["file"]=Path.Combine(gallery,"bird-absolute-01.wav"));
      Invalid(sounds,"bird-no-file-01",item=>File.Delete(Path.Combine(gallery,"bird-no-file-01.wav")));
      Invalid(sounds,"bird-directory-01",item=>{File.Delete(Path.Combine(gallery,"bird-directory-01.wav"));Directory.CreateDirectory(Path.Combine(gallery,"bird-directory-01.wav"));});
      Invalid(sounds,"bird-low-duration-01",item=>item["durationSeconds"]=.1);
      Invalid(sounds,"bird-high-duration-01",item=>item["durationSeconds"]=10.1);
      Invalid(sounds,"bird-string-duration-01",item=>item["durationSeconds"]="0.5");
      Invalid(sounds,"bird-mismatch-01",item=>item["durationSeconds"]=.8);
      Invalid(sounds,"bird-family-01",item=>item["family"]="owl");
      Invalid(sounds,"bird-role-01",item=>item["role"]="idle");
      Invalid(sounds,"bird-role-list-01",item=>item["roles"]=new string[]{"event","idle"});
      Invalid(sounds,"bird-duplicate-role-01",item=>item["roles"]=new string[]{"event","event"});
      Invalid(sounds,"bird-role-primary-01",item=>item["roles"]=new string[]{"flight"});
      Invalid(sounds,"bird-loop-01",item=>item["loop"]=true);
      Invalid(sounds,"bird-label-01",item=>item["name"]=new Dictionary<string,object>{{"ru","Только один язык"}});
      Invalid(sounds,"bird-species-01",item=>item["species"]="not a species object");
      Invalid(sounds,"bird-unverified-01",item=>((Dictionary<string,object>)item["source"])["speciesTitleVerified"]=false);
      Invalid(sounds,"bird-time-01",item=>((Dictionary<string,object>)item["source"])["endSeconds"]=.1);
      Invalid(sounds,"bird-peak-01",item=>item["peak"]=1.2);
      Invalid(sounds,"bird-rms-01",item=>item["rms"]=.9);
      Invalid(sounds,"bird-tag-01",item=>item["tags"]=new string[]{"../idle"});
      Invalid(sounds,"bird-bad-wave-01",item=>{byte[] bytes=Wave();bytes[0]=0;File.WriteAllBytes(Path.Combine(gallery,"bird-bad-wave-01.wav"),bytes);});
      Check(CustomOwlSounds.RegularGalleryAttributes(FileAttributes.Directory,FileAttributes.Archive),"Regular file rejected");Check(!CustomOwlSounds.RegularGalleryAttributes(FileAttributes.Directory|FileAttributes.ReparsePoint,FileAttributes.Normal),"Reparse directory accepted");Check(!CustomOwlSounds.RegularGalleryAttributes(FileAttributes.Directory,FileAttributes.ReparsePoint),"Reparse file accepted");Check(!CustomOwlSounds.RegularGalleryAttributes(FileAttributes.Directory,FileAttributes.Directory),"Directory accepted as WAV");
      Save(valid);Check(Birds(sounds)==1,"Valid catalog not recovered");File.Delete(Path.Combine(gallery,"bird-barn-owl-01.wav"));Check(Birds(sounds)==0,"Deleted WAV remained available");Check(sounds.Resolve("event","bird-barn-owl-01")==Path.Combine(stock,"library","owl-event.wav"),"Deleted WAV did not fall back");
      valid=Entry("bird-barn-owl-01");Save(valid);Check(Birds(sounds)==1,"Restored WAV unavailable");byte[] corrupt=Wave();corrupt[0]=0;File.WriteAllBytes(Path.Combine(gallery,"bird-barn-owl-01.wav"),corrupt);File.SetLastWriteTimeUtc(Path.Combine(gallery,"bird-barn-owl-01.wav"),DateTime.UtcNow.AddMinutes(1));Check(Birds(sounds)==0,"Changed invalid WAV bypassed cache validation");
      File.WriteAllText(Path.Combine(stock,"gallery-catalog.json"),"{broken");Check(Catalog(sounds).Count==10,"Broken JSON removed core fallback");File.WriteAllText(Path.Combine(stock,"gallery-catalog.json"),"{\"entries\":\"not an array\"}");Check(Catalog(sounds).Count==10,"Wrong entries schema accepted");
      var many=new List<object>();for(int i=1;i<=100;i++)many.Add(Entry("bird-many-"+i.ToString("000")));Save(many.ToArray());Check(Catalog(sounds).Count==110,"Hundred-clip gallery failed");Check(sounds.Resolve("success","bird-many-100")==Path.Combine(gallery,"bird-many-100.wav"),"Hundredth clip failed");
      sounds.Import("event",Path.Combine(gallery,"bird-many-001.wav"));Check(sounds.Flags()["event"],"Custom import regressed");Check(sounds.Resolve("event","custom")==Path.Combine(root,"private","event.wav"),"Private custom path changed");sounds.Reset("event");Check(!sounds.Flags()["event"],"Custom reset regressed");CustomOwlSounds.SelfTest();
      Console.WriteLine("PASS: "+assertions+" assertions; 100 gallery clips + unchanged 10 core sounds; five-role assignment, schema/path/regular-file/WAV guards, missing/corrupt assets, cache invalidation, metadata, defaults and original import self-tests. No playback, UI, bridge or loops.");Console.WriteLine("Isolated fixtures: "+root);return 0;
    }catch(Exception error){Console.Error.WriteLine(error);return 1;}
  }
}
