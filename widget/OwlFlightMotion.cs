using System;
using System.Windows;

namespace VabesCompanion {
  // Position and lift curves are independent of alerts, audio, and process control.
  public static class OwlFlightMotion {
    const double EntrySeconds=1.8,OrbitSeconds=12,ReturnSeconds=2.6,HoverSeconds=4.5,LandingSeconds=2.4;
    public const double LapSeconds=EntrySeconds+OrbitSeconds+ReturnSeconds+HoverSeconds;
    public const double SeriesSeconds=LapSeconds*3+LandingSeconds;
    public const double ManualSeconds=LapSeconds+LandingSeconds;
    public const double CancellationSeconds=0.9;
    static double Clamp(double v,double lo,double hi){return Math.Max(lo,Math.Min(hi,v));}
    static double Unit(double v){return double.IsNaN(v)||double.IsInfinity(v)?0:Clamp(v,0,1);}
    static double Ease(double v){v=Unit(v);return v*v*v*(10+v*(-15+6*v));}
    static Point Limit(Point p,Rect area,Size size){return new Point(Clamp(p.X,area.Left,Math.Max(area.Left,area.Right-size.Width)),Clamp(p.Y,area.Top,Math.Max(area.Top,area.Bottom-size.Height)));}
    static Point Blend(Point from,Point to,double u){double e=Ease(u);return new Point(from.X+(to.X-from.X)*e,from.Y+(to.Y-from.Y)*e);}
    static Point Hermite(Point a,Point b,Vector va,Vector vb,double u,double duration){u=Unit(u);double u2=u*u,u3=u2*u;return new Point((2*u3-3*u2+1)*a.X+(u3-2*u2+u)*va.X*duration+(-2*u3+3*u2)*b.X+(u3-u2)*vb.X*duration,(2*u3-3*u2+1)*a.Y+(u3-2*u2+u)*va.Y*duration+(-2*u3+3*u2)*b.Y+(u3-u2)*vb.Y*duration);}
    static Point HoverHome(Point home,Rect area,Size size){double right=Math.Max(area.Left,area.Right-size.Width),bottom=Math.Max(area.Top,area.Bottom-size.Height);double dx=home.X>(area.Left+right)/2?-6:6,dy=home.Y-area.Top>=28?-24:24;return Limit(new Point(home.X+dx,home.Y+dy),area,size);}
    public static Point Position(double phase,Rect area,Size size,Point home){return PositionCore(phase,area,size,home,3);}
    public static Point ManualPosition(double phase,Rect area,Size size,Point home){return PositionCore(phase,area,size,home,1);}
    static Point PositionCore(double phase,Rect area,Size size,Point originalHome,int laps){
      Point home=Limit(originalHome,area,size),hover=HoverHome(home,area,size);double seconds=Unit(phase)*(LapSeconds*laps+LandingSeconds);
      if(seconds>=LapSeconds*laps)return Blend(hover,home,(seconds-LapSeconds*laps)/LandingSeconds);
      int lap=Math.Min(laps-1,(int)(seconds/LapSeconds));double local=seconds-lap*LapSeconds;
      double w=Math.Max(0,area.Width-size.Width),h=Math.Max(0,area.Height-size.Height),cx=area.Left+w/2,cy=area.Top+h/2,rx=w*.43,ry=h*.43;
      double angle=Math.Atan2(ry>0?(hover.Y-cy)/ry:0,rx>0?(hover.X-cx)/rx:0),omega=2*Math.PI/OrbitSeconds;
      Point anchor=new Point(cx+rx*Math.Cos(angle),cy+ry*Math.Sin(angle));Vector velocity=new Vector(-rx*Math.Sin(angle)*omega,ry*Math.Cos(angle)*omega);Point p;
      if(local<EntrySeconds)p=Hermite(lap==0?home:hover,anchor,new Vector(),velocity,local/EntrySeconds,EntrySeconds);
      else if(local<EntrySeconds+OrbitSeconds){double theta=angle+(local-EntrySeconds)*omega;p=new Point(cx+rx*Math.Cos(theta),cy+ry*Math.Sin(theta));}
      else if(local<EntrySeconds+OrbitSeconds+ReturnSeconds)p=Hermite(anchor,hover,velocity,new Vector(),(local-EntrySeconds-OrbitSeconds)/ReturnSeconds,ReturnSeconds);
      else{double u=(local-EntrySeconds-OrbitSeconds-ReturnSeconds)/HoverSeconds,envelope=Math.Pow(Math.Sin(Math.PI*u),2);p=new Point(hover.X+5*envelope*Math.Sin(2*Math.PI*u),hover.Y+3*envelope*Math.Sin(4*Math.PI*u));}
      return Limit(p,area,size);
    }
    public static double Lift(double phase){return LiftCore(phase,3);}
    public static double ManualLift(double phase){return LiftCore(phase,1);}
    static double LiftCore(double phase,int laps){double t=Unit(phase)*(LapSeconds*laps+LandingSeconds);if(t>=LapSeconds*laps)return .78*(1-Ease((t-LapSeconds*laps)/LandingSeconds));int lap=(int)(t/LapSeconds);double local=t-lap*LapSeconds;if(local<EntrySeconds)return (lap==0?0:.78)+(.85-(lap==0?0:.78))*Ease(local/EntrySeconds);if(local<EntrySeconds+OrbitSeconds)return .85;if(local<EntrySeconds+OrbitSeconds+ReturnSeconds)return .85-.07*Ease((local-EntrySeconds-OrbitSeconds)/ReturnSeconds);return .78;}
    public static Point ReturnPosition(double phase,Point from,Point home){return Blend(from,home,phase);}
    public static void SelfTest(){
      foreach(Rect area in new[]{new Rect(0,0,1920,1040),new Rect(-1920,-100,1920,1040),new Rect(0,0,120,120)}){
        Size size=new Size(96,96);Point home=new Point(area.Right-size.Width-12,area.Bottom-size.Height-12);
        foreach(int laps in new[]{1,3}){
          double duration=LapSeconds*laps+LandingSeconds;Func<double,Point> point=p=>PositionCore(p,area,size,home,laps);
          Point previous=point(0);double maxSpeed=0;
          for(int i=0;i<=8000;i++){double phase=i/8000.0;Point p=point(phase);double lift=LiftCore(phase,laps);if(double.IsNaN(p.X)||double.IsInfinity(p.X)||double.IsNaN(p.Y)||double.IsInfinity(p.Y)||p.X<area.Left||p.Y<area.Top||p.X>area.Right-size.Width||p.Y>area.Bottom-size.Height||lift<0||lift>1)throw new Exception("Flight position/lift escaped bounds");if(i>0)maxSpeed=Math.Max(maxSpeed,(p-previous).Length/(duration/8000));previous=p;}
          if((point(0)-home).Length>1e-6||(point(1)-home).Length>1e-6||LiftCore(1,laps)!=0)throw new Exception("Flight must start and land at home");
          if(area.Width>500&&maxSpeed>600)throw new Exception("Flight cruise is too fast");
          for(int lap=0;lap<laps;lap++){
            foreach(double join in new[]{0,EntrySeconds,EntrySeconds+OrbitSeconds,EntrySeconds+OrbitSeconds+ReturnSeconds,LapSeconds}){
              double at=(lap*LapSeconds+join)/duration;if(at<=0||at>=1)continue;double step=.0001/duration;Point a=point(at-step),b=point(at),c=point(at+step);if((a-c).Length>.2||((b-a)-(c-b)).Length/.0001>3)throw new Exception("Flight velocity is discontinuous");
            }
            if(area.Width>500){double t=(lap*LapSeconds+EntrySeconds+OrbitSeconds+ReturnSeconds+HoverSeconds*.4)/duration;Point hover=point(t);if((hover-home).Length<12||(point(t+.005)-hover).Length<.05||LiftCore(t,laps)<.7)throw new Exception("Hover must stay gently airborne");}
          }
        }
      }
      if(SeriesSeconds<50||ManualSeconds<15)throw new Exception("Flight pacing must remain calm");
    }
  }
}
