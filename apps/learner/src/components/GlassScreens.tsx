export default function GlassScreens() {
  return (
    <div className="glass-screens" aria-hidden="true">
      <div className="glass-screen glass-screen-left">
        <div className="glass-window-bar"><i /><i /><i /><span>HeroStage.tsx</span></div>
        <div className="glass-code"><b>export const</b> CurvedGlassArc = () =&gt; {"{"}<br /><em>const</em> [angle, setAngle] = useState(22);<br /><em>return</em> (&lt;Stage perspective="1200px"&gt;<br /><strong>&nbsp;&nbsp;&lt;GlassPanel blur=&#123;14&#125; /&gt;</strong><br />&lt;/Stage&gt;);</div>
      </div>
      <div className="glass-screen glass-screen-center">
        <div className="glass-center-label"><span>●</span> live workspace <b>42%</b></div>
        <div className="glass-editor">
          <div className="glass-editor-line" /><div className="glass-editor-line short" /><div className="glass-editor-line" /><div className="glass-editor-line medium" />
        </div>
        <div className="glass-playbar"><span>▶</span><i /><small>04:18 / 10:12</small></div>
      </div>
      <div className="glass-screen glass-screen-right">
        <div className="glass-window-bar"><span>UP NEXT</span><b>● ● ●</b></div>
        <div className="glass-video-card"><span>Backdrop Blur</span><small>06:40</small></div>
        <div className="glass-video-card"><span>RotateY Arc</span><small>08:15</small></div>
        <div className="glass-video-card"><span>Specular Rim</span><small>05:02</small></div>
      </div>
    </div>
  );
}
