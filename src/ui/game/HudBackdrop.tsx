import './hud-backdrop.css';

interface Props {
  width: number;
  height: number;
  /** Middle of the mainboard */
  centreY: number;
}

const CUT = 330;

/** The BW stat screen: a dark grid, with a lighter band sliced diagonally across it */
function Slash({ width, height }: Props) {
  const band = [
    [0, 0],
    [width - CUT, 0],
    [width, CUT],
    [width, height],
    [CUT, height],
    [0, height - CUT],
  ];
  return (
    <>
      <defs>
        <pattern
          id="hud-grid"
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 0H32V2H0ZM0 0H2V32H0Z" />
        </pattern>
      </defs>
      <polygon className="hud-backdrop__band" points={band.join(' ')} />
      <rect width={width} height={height} fill="url(#hud-grid)" />
      <path
        className="hud-backdrop__slice"
        d={`M${width - CUT} 0L${width} ${CUT}M0 ${height - CUT}L${CUT} ${height}`}
      />
    </>
  );
}

/** The BW battle screen: a Poke Ball around the mainboard, with its band on the halfway line */
function Ball({ width, height, centreY }: Props) {
  return (
    <>
      <rect className="hud-backdrop__top" width={width} height={centreY} />
      <rect className="hud-backdrop__top-shade" width={width} height={60} />
      <rect
        className="hud-backdrop__bottom"
        y={centreY}
        width={width}
        height={height - centreY}
      />
      <rect
        className="hud-backdrop__ring"
        x={-2}
        y={centreY - 18}
        width={width + 4}
        height={36}
      />
      <circle
        className="hud-backdrop__ring"
        cx={width / 2}
        cy={centreY}
        r={330}
      />
      <circle
        className="hud-backdrop__button"
        cx={width / 2}
        cy={centreY}
        r={314}
      />
    </>
  );
}

const BACKDROPS = { slash: Slash, ball: Ball };
/** Change this to switch between them */
const Backdrop = BACKDROPS.slash;

export function HudBackdrop(props: Props) {
  return (
    <svg
      className="hud-backdrop"
      width={props.width}
      height={props.height}
      aria-hidden
    >
      <Backdrop {...props} />
    </svg>
  );
}
