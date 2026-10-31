using System;
using System.Collections.Generic;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Media;
using System.Xml.Linq;

namespace VabesCompanion {
  public static class OwlState {
    public static string Select(bool connected,int working,int decisions,int alerts,int warnings) {
      if(!connected)return "offline";if(alerts>0)return "alert";if(decisions>0)return "attention";if(warnings>0)return "thinking";return working>0?"working":"calm";
    }
  }
  // Cached shared vector geometry. The frame loop changes transforms only.
  public sealed class OwlAvatar:FrameworkElement {
    readonly DrawingGroup scene=new DrawingGroup();
    readonly Dictionary<string,DrawingGroup> parts=new Dictionary<string,DrawingGroup>();
    readonly Dictionary<string,Brush> brushes=new Dictionary<string,Brush>();
    readonly TranslateTransform bodyMove=new TranslateTransform(),gaze=new TranslateTransform(),brows=new TranslateTransform(),headYawMove=new TranslateTransform(),faceYawMove=new TranslateTransform(),eyesYawMove=new TranslateTransform(),beakYawMove=new TranslateTransform(),mouthYawMove=new TranslateTransform();
    readonly TranslateTransform leftFootMove=new TranslateTransform(),rightFootMove=new TranslateTransform();
    readonly RotateTransform leftFootTurn=new RotateTransform(0,103,232),rightFootTurn=new RotateTransform(0,152,232);
    readonly RotateTransform bodyBank=new RotateTransform(0,128,156);
    readonly RotateTransform headTurn=new RotateTransform(0,128,132),leftTurn=new RotateTransform(0,78,133),rightTurn=new RotateTransform(0,178,133);
    readonly ScaleTransform eyesScale=new ScaleTransform(1,1,128,100),beak=new ScaleTransform(1,1,128,113),headYawScale=new ScaleTransform(1,1,128,132),farLeftEye=new ScaleTransform(1,1,85,100),farRightEye=new ScaleTransform(1,1,171,100);
    readonly Random random=new Random();
    readonly System.Diagnostics.Stopwatch watch=System.Diagnostics.Stopwatch.StartNew();
    double previous,nextBlink=3.8,blinkStart=-10,waveUntil,moodSince,activeUntil,flightAmount,glitchStart=-100,nextLook=8,lookTilt,tilt,wingLeft,wingRight,eyeY=1,pupilX,pupilY,browY,pointerX,pointerY,yawDirection;
    double flightVX,flightVY,bankAngle,walkPhase,walkSpeed;
    bool walking;
    bool pointerKnown,waiting;
    [StructLayout(LayoutKind.Sequential)]struct CursorPoint {public int X,Y;}
    [DllImport("user32.dll")]static extern bool GetCursorPos(out CursorPoint point);
    bool subscribed,motion=true;
    string mood="offline";
    public string Mood {get{return mood;}}
    public bool EventOnly=true;
    public int RenderedFrames {get;private set;}
    public bool Motion {get{return motion;}set{motion=value;UpdateSubscription();Pose(watch.Elapsed.TotalSeconds,1);InvalidateVisual();}}
    static double N(XElement e,string key,double fallback){var a=e.Attribute(key);return a==null?fallback:double.Parse(a.Value,CultureInfo.InvariantCulture);}
    public OwlAvatar(string path){
      var svg=XDocument.Load(path).Root;
      foreach(var e in svg.Descendants()){
        if(e.Name.LocalName!="linearGradient"&&e.Name.LocalName!="radialGradient")continue;
        GradientBrush b;
        if(e.Name.LocalName=="linearGradient")b=new LinearGradientBrush{StartPoint=new Point(N(e,"x1",0),N(e,"y1",0)),EndPoint=new Point(N(e,"x2",1),N(e,"y2",1))};
        else b=new RadialGradientBrush{Center=new Point(N(e,"cx",0.5),N(e,"cy",0.5)),GradientOrigin=new Point(N(e,"cx",0.5),N(e,"cy",0.5)),RadiusX=N(e,"r",0.5),RadiusY=N(e,"r",0.5)};
        foreach(var stop in e.Elements())b.GradientStops.Add(new GradientStop((Color)ColorConverter.ConvertFromString((string)stop.Attribute("stop-color")),N(stop,"offset",0)));
        b.Freeze();brushes[(string)e.Attribute("id")]=b;
      }
      foreach(var e in svg.Elements())if(e.Name.LocalName!="defs")scene.Children.Add(Read(e));
      // The source keeps both feet in one path. Split its cached figures once,
      // preserving the shared artwork while giving each foot its own tiny step.
      var footSource=(DrawingGroup)parts["body"].Children[4];var footDrawing=(GeometryDrawing)footSource.Children[0];var feet=PathGeometry.CreateFromGeometry(footDrawing.Geometry);
      if(feet.Figures.Count==2){footSource.Children.Clear();for(int n=0;n<2;n++){var geometry=new PathGeometry();geometry.Figures.Add(feet.Figures[n].Clone());geometry.Freeze();var group=new DrawingGroup();group.Children.Add(new GeometryDrawing(footDrawing.Brush,footDrawing.Pen,geometry));var transform=new TransformGroup();transform.Children.Add(n==0?leftFootTurn:rightFootTurn);transform.Children.Add(n==0?leftFootMove:rightFootMove);group.Transform=transform;footSource.Children.Add(group);}}
      var headPose=new TransformGroup();headPose.Children.Add(headYawScale);headPose.Children.Add(headYawMove);headPose.Children.Add(headTurn);
      var eyePose=new TransformGroup();eyePose.Children.Add(eyesYawMove);eyePose.Children.Add(eyesScale);var beakPose=new TransformGroup();beakPose.Children.Add(beak);beakPose.Children.Add(beakYawMove);
      var bodyPose=new TransformGroup();bodyPose.Children.Add(bodyBank);bodyPose.Children.Add(bodyMove);scene.Transform=bodyPose;parts["head"].Transform=headPose;parts["left-wing"].Transform=leftTurn;parts["right-wing"].Transform=rightTurn;parts["eyes"].Transform=eyePose;parts["pupils"].Transform=gaze;parts["brows"].Transform=brows;parts["beak"].Transform=beakPose;parts["mouth"].Transform=mouthYawMove;parts["lids"].Transform=eyesYawMove;parts["eye-glow"].Transform=eyesYawMove;
      // The second head path is the existing facial disc. All geometry stays
      // cached; layered parallax provides yaw without reflecting the artwork.
      ((DrawingGroup)parts["head"].Children[1]).Transform=faceYawMove;
      for(int i=0;i<6;i++){((DrawingGroup)parts["eyes"].Children[i]).Transform=i%2==0?farLeftEye:farRightEye;((DrawingGroup)parts["pupils"].Children[i]).Transform=i%2==0?farLeftEye:farRightEye;}
      for(int i=0;i<2;i++)((DrawingGroup)parts["lids"].Children[i]).Transform=i==0?farLeftEye:farRightEye;
      for(int i=0;i<4;i++)((DrawingGroup)parts["eye-glow"].Children[i]).Transform=i%2==0?farLeftEye:farRightEye;
      Loaded+=delegate{UpdateSubscription();};Unloaded+=delegate{Unsubscribe();};IsVisibleChanged+=delegate{UpdateSubscription();};Pose(0,1);
    }
    Brush Paint(string value){if(string.IsNullOrEmpty(value)||value=="none")return null;if(value.StartsWith("url(#"))return brushes[value.Substring(5,value.Length-6)];var b=new SolidColorBrush((Color)ColorConverter.ConvertFromString(value));b.Freeze();return b;}
    Drawing Read(XElement e){
      var group=new DrawingGroup();var id=(string)e.Attribute("id");if(id!=null)parts[id]=group;group.Opacity=N(e,"opacity",1);
      if(e.Name.LocalName=="g"){foreach(var child in e.Elements())group.Children.Add(Read(child));return group;}
      Geometry shape=null;if(e.Name.LocalName=="path")shape=Geometry.Parse((string)e.Attribute("d"));if(e.Name.LocalName=="ellipse")shape=new EllipseGeometry(new Point(N(e,"cx",0),N(e,"cy",0)),N(e,"rx",0),N(e,"ry",0));
      if(shape!=null){shape.Freeze();var stroke=Paint((string)e.Attribute("stroke"));Pen pen=null;if(stroke!=null){pen=new Pen(stroke,N(e,"stroke-width",1));if((string)e.Attribute("stroke-linecap")=="round")pen.StartLineCap=pen.EndLineCap=PenLineCap.Round;pen.Freeze();}group.Children.Add(new GeometryDrawing(Paint((string)e.Attribute("fill")),pen,shape));}return group;
    }
    void UpdateSubscription(){if(IsLoaded&&IsVisible&&motion&&SystemParameters.ClientAreaAnimation&&(!EventOnly||watch.Elapsed.TotalSeconds<activeUntil)){if(!subscribed){previous=watch.Elapsed.TotalSeconds;CompositionTarget.Rendering+=Render;subscribed=true;}}else Unsubscribe();}
    void Unsubscribe(){if(subscribed){CompositionTarget.Rendering-=Render;subscribed=false;}}
    void Render(object sender,EventArgs e){double t=watch.Elapsed.TotalSeconds,dt=t-previous;double rate=t<activeUntil||flightAmount>0||t-glitchStart<1.35?65:32;if(dt<1.0/rate)return;previous=t;ReadPointer();Pose(t,Math.Min(dt,0.1));RenderedFrames++;InvalidateVisual();if(EventOnly&&t>=activeUntil)Unsubscribe();}
    // Sample only while this visible rig is rendering. No input hook or history
    // is needed: PointFromScreen accounts for the current monitor DPI.
    void ReadPointer(){
      CursorPoint point;if(!motion||!SystemParameters.ClientAreaAnimation||!IsVisible||!GetCursorPos(out point)){pointerKnown=false;return;}
      try{var local=PointFromScreen(new Point(point.X,point.Y));var direction=PointerDirection(local.X-ActualWidth/2,local.Y-ActualHeight/2,ActualWidth,ActualHeight);pointerX=direction.X;pointerY=direction.Y;pointerKnown=true;}catch(InvalidOperationException){pointerKnown=false;}
    }
    static bool Finite(double value){return !double.IsNaN(value)&&!double.IsInfinity(value);}
    internal static double YawScale(double direction){return Math.Cos(Math.Max(-1,Math.Min(1,Finite(direction)?direction:0))*42*Math.PI/180);}
    internal static Vector PointerDirection(double dx,double dy,double width,double height){
      if(!Finite(dx)||!Finite(dy)||!Finite(width)||!Finite(height)||width<=0||height<=0)return new Vector();
      double x=dx/Math.Max(160,width*2),y=dy/Math.Max(120,height*2);
      return new Vector(x/(1+Math.Abs(x)),y/(1+Math.Abs(y)));
    }
    public static void SelfTest(){
      foreach(double x in new[]{-100000.0,-300,0,300,100000})foreach(double y in new[]{-100000.0,0,100000}){
        var direction=PointerDirection(x,y,96,96);if(!Finite(direction.X)||!Finite(direction.Y)||Math.Abs(direction.X)>1||Math.Abs(direction.Y)>1||Math.Sign(direction.X)!=Math.Sign(x)||Math.Sign(direction.Y)!=Math.Sign(y))throw new Exception("Pointer pose bounds failed");
      }
      if(PointerDirection(double.NaN,1,96,96).Length!=0||PointerDirection(1,double.PositiveInfinity,96,96).Length!=0||PointerDirection(1,1,0,96).Length!=0)throw new Exception("Pointer pose finite guard failed");
      for(int n=-100;n<=100;n++){double direction=n/100.0,scale=YawScale(direction);if(!Finite(scale)||scale<0.74||scale>1||Math.Abs(scale-YawScale(-direction))>0.000001)throw new Exception("Natural yaw projection bounds failed");}
      for(int n=0;n<=100;n++){var feet=WalkFootLift(n/100.0,7);if(!Finite(feet.X)||!Finite(feet.Y)||feet.X<0||feet.Y<0||feet.X>4.5||feet.Y>4.5||feet.X*feet.Y>0)throw new Exception("Alternating foot pose bounds failed");}if(WalkFootLift(.3,0).Length!=0||WalkFootLift(.3,double.NaN).Length!=0)throw new Exception("Static walk pose failed");
      if(YawScale(double.NaN)!=1||YawScale(0)!=1||YawScale(1)>0.75)throw new Exception("Yaw projection must be visible and never flip");
    }
    public void SetMood(string state){if(mood!=state)moodSince=watch.Elapsed.TotalSeconds;mood=state;Pose(watch.Elapsed.TotalSeconds,motion?0.016:1);InvalidateVisual();}
    public void Pulse(){if(motion){activeUntil=watch.Elapsed.TotalSeconds+8;UpdateSubscription();}}
    public void Wave(){if(motion){waveUntil=watch.Elapsed.TotalSeconds+1.5;activeUntil=waveUntil;UpdateSubscription();}}
    public void SetFlightVelocity(double vx,double vy){flightVX=Finite(vx)?Math.Max(-1000,Math.Min(1000,vx)):0;flightVY=Finite(vy)?Math.Max(-1000,Math.Min(1000,vy)):0;}
    public void SetFlight(double amount){flightAmount=Math.Max(0,Math.Min(1,amount));if(flightAmount>0&&motion){activeUntil=watch.Elapsed.TotalSeconds+8;UpdateSubscription();}Pose(watch.Elapsed.TotalSeconds,0.016);InvalidateVisual();}
    public void SetWalk(double phase,double speed){walkPhase=Finite(phase)?Math.Max(0,Math.Min(1,phase)):0;walkSpeed=Finite(speed)?Math.Max(-30,Math.Min(30,speed)):0;walking=walkPhase>0&&walkPhase<1;if(walking&&motion){activeUntil=watch.Elapsed.TotalSeconds+1;UpdateSubscription();}Pose(watch.Elapsed.TotalSeconds,0.016);InvalidateVisual();}
    internal static Vector WalkFootLift(double phase,double speed){double step=Math.Sin((Finite(phase)?Math.Max(0,Math.Min(1,phase)):0)*6.8*2*Math.PI/.9),blend=Math.Min(1,Math.Abs(Finite(speed)?speed:0)/7);return new Vector(Math.Max(0,step)*4.5*blend,Math.Max(0,-step)*4.5*blend);}
    public void SetWaiting(bool value){waiting=value;UpdateSubscription();Pose(watch.Elapsed.TotalSeconds,0.016);InvalidateVisual();}
    public void Glitch(){if(!motion||!SystemParameters.ClientAreaAnimation)return;glitchStart=watch.Elapsed.TotalSeconds;activeUntil=Math.Max(activeUntil,glitchStart+1.35);UpdateSubscription();}
    public void CallAttention(){moodSince=watch.Elapsed.TotalSeconds;Pulse();}
    public void Acknowledge(){moodSince=watch.Elapsed.TotalSeconds-10;activeUntil=0;UpdateSubscription();Pose(watch.Elapsed.TotalSeconds,1);InvalidateVisual();}
    static double Mix(double from,double to,double a){return from+(to-from)*a;}
    void Pose(double t,double dt,bool explicitPreview=false){
      bool moving=explicitPreview||motion&&SystemParameters.ClientAreaAnimation&&(!EventOnly||t<activeUntil);string s=mood;double blend=moving?1-Math.Exp(-dt*10):1;
      if(moving&&t>=nextBlink){blinkStart=t;nextBlink=t+3.2+random.NextDouble()*3.5;}double blink=moving?Math.Max(0,1-Math.Abs(t-blinkStart-0.09)/0.09):0;
      if(moving&&t>=nextLook){lookTilt=random.NextDouble()*3.6-1.8;nextLook=t+8+random.NextDouble()*12;}
      double targetTilt=s=="thinking"?-9:s=="attention"?7:s=="offline"?-5:s=="bored"?-10:s=="happy"?-4:s=="alert"?3:0,targetLeft=s=="bored"?-4:s=="happy"?12:s=="alert"?4:0,targetRight=s=="bored"?4:s=="happy"?-12:s=="attention"?-12:s=="alert"?-16:0;
      if(moving){targetTilt+=Math.Sin(t*0.8)*1.4;if(s=="alert"){bool burst=t-moodSince<8;targetLeft=burst?18+Math.Sin(t*7)*14:4;targetRight=burst?-18-Math.Sin(t*7)*14:-16;targetTilt=burst?Math.Sin(t*4)*3:3;}else if(s=="attention")targetRight=t-moodSince<8?-26-Math.Sin(t*3)*12:-12;else if(s=="happy"){targetLeft=12+Math.Sin(t*3)*5;targetRight=-12-Math.Sin(t*3)*5;}if(t<waveUntil)targetRight=-48-Math.Sin(t*9)*14;}
      if(moving&&waiting&&flightAmount==0&&t>=waveUntil)targetRight=s=="bored"?-18-Math.Sin(t*1.8)*5:-27-Math.Sin(t*2.1)*8;
      if(moving&&flightAmount>0){double glide=.18+.82*Math.Pow(.5+.5*Math.Sin(t*.85),2);double flap=(29+Math.Sin(t*4.2)*12*glide)*flightAmount;targetLeft=flap;targetRight=-flap;targetTilt=-2*flightAmount;}
      else if(moving){double feather=Math.Sin(t*0.47)*0.9;targetLeft+=feather;targetRight-=feather;targetTilt+=lookTilt*(s=="resting"?0.35:1);}
      double gazeWeight=(s=="resting"?0.35:s=="bored"?0.55:1)*(1-.7*flightAmount);
      double px=moving&&pointerKnown?pointerX*gazeWeight:0,py=moving&&pointerKnown?pointerY*gazeWeight:0;
      if(moving&&pointerKnown)targetTilt=Math.Max(-18,Math.Min(18,targetTilt+px*2.5+py*2));
      tilt=Mix(tilt,targetTilt,blend);wingLeft=Mix(wingLeft,targetLeft,blend);wingRight=Mix(wingRight,targetRight,blend);
      double targetEyes=s=="resting"?0.15:s=="bored"?0.55:s=="happy"?0.12:s=="alert"?1.07:s=="offline"?0.75:1;
      double targetPupilX=moving&&pointerKnown?px*5+(s=="thinking"?-1:0):s=="thinking"?-5:s=="working"&&moving?Math.Sin(t*0.9)*3:0;
      double targetPupilY=moving&&pointerKnown?py*3+(s=="thinking"?-1:0):s=="thinking"?-3:0;
      eyeY=Mix(eyeY,targetEyes,blend);pupilX=Mix(pupilX,targetPupilX,blend);pupilY=Mix(pupilY,targetPupilY,blend);browY=Mix(browY,s=="alert"?-3:s=="attention"?-1:s=="resting"?3:0,blend);
      yawDirection=Mix(yawDirection,px,blend);double q=yawDirection;headYawMove.X=q*6;headYawScale.ScaleX=YawScale(q);faceYawMove.X=q*9;eyesYawMove.X=q*7;beakYawMove.X=q*16;mouthYawMove.X=q*15;farLeftEye.ScaleX=1-Math.Max(0,q)*0.12;farRightEye.ScaleX=1-Math.Max(0,-q)*0.12;
      double targetBank=moving&&flightAmount>0?Math.Max(-4,Math.Min(4,flightVX/350*3-flightVY/350*1.5)):0;bankAngle=Mix(bankAngle,targetBank,moving?1-Math.Exp(-dt*3):1);bodyBank.Angle=bankAngle;bodyMove.Y=moving?Math.Sin(t*1.7)*(flightAmount>0?.25:s=="alert"?1.3:.9):0;if(moving&&s=="happy")bodyMove.Y-=Math.Abs(Math.Sin(t*3))*2;
      var feetLift=WalkFootLift(walkPhase,moving&&walking&&flightAmount==0?walkSpeed:0);double walkBlend=moving&&walking&&flightAmount==0?Math.Min(1,Math.Abs(walkSpeed)/7):0,step=Math.Sin(walkPhase*6.8*2*Math.PI/.9),bob=Math.Abs(step)*1.3*walkBlend;
      leftFootMove.Y=bob-feetLift.X;rightFootMove.Y=bob-feetLift.Y;leftFootMove.X=step*1.2*walkBlend;rightFootMove.X=-step*1.2*walkBlend;leftFootTurn.Angle=step*3*walkBlend;rightFootTurn.Angle=-step*3*walkBlend;bodyMove.Y-=bob;if(walkBlend>0){bodyBank.Angle+=Math.Sign(walkSpeed)*.7*walkBlend;tilt+=Math.Sign(walkSpeed)*.8*walkBlend;}
      double spin=0,progress=(t-glitchStart)/1.35;if(moving&&progress>=0&&progress<1)spin=360*progress*progress*(3-2*progress);
      headTurn.Angle=tilt+spin;leftTurn.Angle=wingLeft;rightTurn.Angle=wingRight;eyesScale.ScaleY=Math.Max(0.02,eyeY*(1-blink));parts["lids"].Opacity=s=="happy"||s=="resting"?1:blink>0.75?1:0;
      gaze.X=pupilX;gaze.Y=pupilY;brows.X=q*9;brows.Y=browY;double talking=moving&&s=="alert"&&t-moodSince<8?(Math.Sin(t*7)+1)*0.5:0;parts["mouth"].Opacity=s=="alert"?0.8:0;beak.ScaleY=1-talking*0.25;
      parts["eye-glow"].Opacity=s=="alert"||s=="attention"?(moving?0.35+0.2*(Math.Sin(t*1.8)+1):0.5):0;
    }
    public void RenderWalkPose(double phase,double speed){mood="bored";pointerKnown=false;walking=phase>0&&phase<1;walkPhase=phase;walkSpeed=speed;flightAmount=0;Pose(phase*6.8,1,true);InvalidateVisual();}
    public void RenderFlightPose(double time,double lift,double vx,double vy){mood="working";pointerKnown=false;flightAmount=Math.Max(0,Math.Min(1,lift));SetFlightVelocity(vx,vy);nextBlink=100;nextLook=100;lookTilt=0;Pose(time,1,true);InvalidateVisual();}
    public void RenderPose(string state,double time){mood=state;Pose(time,1);InvalidateVisual();}
    // Explicit deterministic preview, separate from live cursor sampling.
    public void RenderPointerPose(string state,double horizontal,double vertical){mood=state;pointerKnown=true;pointerX=Finite(horizontal)?Math.Max(-1,Math.Min(1,horizontal)):0;pointerY=Finite(vertical)?Math.Max(-1,Math.Min(1,vertical)):0;nextBlink=100;nextLook=100;lookTilt=0;Pose(0,1,true);InvalidateVisual();}
    protected override void OnRender(DrawingContext dc){base.OnRender(dc);dc.PushTransform(new ScaleTransform(ActualWidth/304,ActualHeight/304));dc.PushTransform(new TranslateTransform(24,24));dc.DrawDrawing(scene);dc.Pop();dc.Pop();}
  }
}
