using System;
using System.IO;
using System.Globalization;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Xml.Linq;

// Render only vector paths and typography. No UI window or browser is opened.
public static class LogoPreview {
  static readonly Brush Bg=Brush("#181818"), Card=Brush("#202020"), Line=Brush("#353535"), Ink=Brush("#f1efea"), Muted=Brush("#a7a59f"), Gold=Brush("#d6c4a5"), Light=Brush("#e8e5df");
  static string root;
  static Brush Brush(string value){var b=new SolidColorBrush((Color)ColorConverter.ConvertFromString(value));b.Freeze();return b;}
  static void Text(DrawingContext d,string text,double x,double y,double size,Brush color,double width,bool bold=false){
    var t=new FormattedText(text,CultureInfo.GetCultureInfo("ru-RU"),FlowDirection.LeftToRight,new Typeface(new FontFamily("Segoe UI"),FontStyles.Normal,bold?FontWeights.SemiBold:FontWeights.Normal,FontStretches.Normal),size,color,1.0);
    t.MaxTextWidth=width;t.TextAlignment=TextAlignment.Left;d.DrawText(t,new Point(x,y));
  }
  static void Mark(DrawingContext d,string file,double cx,double top,double size,Brush paint){
    var svg=XDocument.Load(Path.Combine(root,file)).Root;
    d.PushTransform(new TranslateTransform(cx-size/2,top));d.PushTransform(new ScaleTransform(size/64,size/64));
    foreach(var child in svg.Elements()){
      Geometry geo=null;
      if(child.Name.LocalName=="path")geo=Geometry.Parse((string)child.Attribute("d"));
      if(child.Name.LocalName=="polygon"){
        string pts=(string)child.Attribute("points");var parts=pts.Split(' ');string path="M"+parts[0];for(int i=1;i<parts.Length;i++)path+=" L"+parts[i];path+=" Z";geo=Geometry.Parse(path);
      }
      if(geo!=null){geo.Freeze();d.DrawGeometry(paint,null,geo);}
    }
    d.Pop();d.Pop();
  }
  static void Save(DrawingVisual visual,string path,int w,int h){var image=new RenderTargetBitmap(w,h,96,96,PixelFormats.Pbgra32);image.Render(visual);var encoder=new PngBitmapEncoder();encoder.Frames.Add(BitmapFrame.Create(image));using(var file=File.Create(path))encoder.Save(file);}
  [STAThread]public static void Main(string[] args){
    root=Path.GetFullPath(args[0]);var names=new[]{"00-original-champagne.svg","01-feather-champagne.svg","02-wings-champagne.svg","03-owl-champagne.svg"};
    var titles=new[]{"Оригинал","Перо","Крылья","Сова"};
    var descriptions=new[]{"Два штриха. Исходный знак Vabes.","Знакомый V с лёгким намёком на перо.","Больше движения: V раскрывается в крылья.","Сова в трёх деталях. Новый самостоятельный знак."};
    var visual=new DrawingVisual();using(var d=visual.RenderOpen()){
      d.DrawRectangle(Bg,null,new Rect(0,0,1600,1020));
      Text(d,"VABES / ЭКСПЕРИМЕНТ СО ЗНАКОМ",64,42,12,Gold,1450,true);
      Text(d,"Тот же характер. Чуть больше совы.",64,83,46,Ink,1470);
      Text(d,"Сохраняем минимализм. Проверяем узнаваемость в большом и маленьком размере.",66,152,17,Muted,1450);
      d.DrawLine(new Pen(Line,1),new Point(64,208),new Point(1536,208));
      for(int i=0;i<4;i++){
        double x=64+i*374,cx=x+174;
        d.DrawRoundedRectangle(Card,new Pen(Line,1),new Rect(x,242,350,610),12,12);
        Text(d,i.ToString("D2")+" / "+(i==0?"ТЕКУЩИЙ":"ВАРИАНТ"),x+24,265,11,i==0?Muted:Gold,302,true);
        Mark(d,names[i],cx,324,200,Gold);
        Text(d,titles[i],x+24,558,25,Ink,302);
        Text(d,descriptions[i],x+24,602,14,Muted,300);
        d.DrawLine(new Pen(Line,1),new Point(x+24,660),new Point(x+326,660));
        Text(d,"МАСШТАБ 1:1",x+24,680,10,Muted,302,true);
        double[] sizes={16,24,32};for(int j=0;j<3;j++){double px=x+74+j*96;Mark(d,names[i],px,718, sizes[j],Gold);Text(d,((int)sizes[j]).ToString()+" px",px-20,770,10,Muted,65);}
        Text(d,i==0?"Эталон для сравнения":"SVG / ПРОЗРАЧНЫЙ ФОН",x+24,815,10,Muted,302);
        d.DrawRoundedRectangle(Light,null,new Rect(x,875,350,80),10,10);Mark(d,names[i],x+48,892,44,Bg);Text(d,"На светлом фоне",x+90,903,13,Brush("#615c53"),235);
      }
      Text(d,"Основной логотип не изменён. Выбираем направление, затем проверяем его в интерфейсе.",64,980,12,Muted,1450);
    }Save(visual,Path.Combine(root,"comparison.png"),1600,1020);
    foreach(string name in names){var mark=new DrawingVisual();using(var d=mark.RenderOpen())Mark(d,name,128,0,256,Gold);Save(mark,Path.Combine(root,Path.GetFileNameWithoutExtension(name)+".png"),256,256);}
  }
}
