import type { ReactNode } from 'react';
import { rond, tour } from './fondOutils';
import styles from './Fond.module.css';

/** Chaque monument est posé sur y = 0, centré en x = 0. */
type Place = { x: number; y: number; taille?: number };
const placer = ({ x, y, taille = 1 }: Place) => `translate(${x} ${y}) scale(${taille})`;

function TourEiffel(p: Place) {
  return (
    <g transform={placer(p)}>
      <path d="M-7-520h14l6 130 22 150 34 130 52 110H78Q60-78 0-82-60-78-78 0h-43l52-110 34-130 22-150z" fill="#a5673f" />
      <path d="M0-520h7l6 130 22 150 34 130 52 110H78Q60-78 0-82z" fill="#84502f" />
      <path d="M-46-246h92v14h-92zM-78-122h156v18H-78zM-16-398h32v10h-32z" fill="#6b3d23" />
      <path
        d="M-9-388L9-350-13-312 17-276-20-250M9-388L-9-350 13-312-17-276 20-250M-32-230L34-180-44-128M32-230L-34-180 44-128M-72-100l-26 60M72-100l26 60"
        fill="none"
        stroke="#e8b98a"
        strokeWidth="4"
      />
      <path d="M0-520v-38" stroke="#84502f" strokeWidth="5" />
      <circle className={styles.scintille} cy="-560" r="8" fill="#ffe08a" />
    </g>
  );
}

function BigBen(p: Place) {
  return (
    <g transform={placer(p)}>
      <path d="M-42-330h84V0h-84z" fill="#cf9f5a" />
      <path d="M10-330h32V0H10z" fill="#b38243" />
      <path d="M-26-240V-14M-9-240V-14M9-240V-14M26-240V-14" stroke="#8a6230" strokeWidth="5" />
      <path d="M-50-340h100v18H-50zM-50-248h100v12H-50zM-48-14h96V0h-96z" fill="#8a6230" />
      <circle cy="-285" r="31" fill="#f7efd9" stroke="#5b4326" strokeWidth="5" />
      <path d="M0-285v-21M0-285l14 9" stroke="#2f2a26" strokeWidth="5" strokeLinecap="round" />
      <path d="M-46-340L-20-392H20L46-340z" fill="#4d6470" />
      <path d="M-20-420h40v28h-40z" fill="#cf9f5a" />
      <path d="M-24-420L0-486 24-420z" fill="#4d6470" />
      <path d="M0-486v-26" stroke="#e8b84a" strokeWidth="5" />
    </g>
  );
}

function Pyramides(p: Place) {
  return (
    <g transform={placer(p)}>
      <path d="M-250 0L-120-150 10 0z" fill="#dda95a" />
      <path d="M-120-150L10 0h-90z" fill="#b5803a" />
      <path d="M-120 0L60-230 240 0z" fill="#ecbd6d" />
      <path d="M60-230L240 0H110z" fill="#c08a42" />
      <path d="M36-200L60-230 78-207 66-196 52-204z" fill="#fbe9c4" />
      <path d="M-84-46h170M-50-90h122M-16-134h82M20-178h50" stroke="#c08a42" strokeWidth="4" opacity="0.7" />
      {/* Chameau */}
      <path d="M-214 0v-34q-2-12 8-14 8-18 18 0 10-18 20 0 10 2 12-16l4-18 18 2v8l-10 2-4 26q-2 12-12 14V0h-6v-26h-34V0z" fill="#8a5a2c" />
    </g>
  );
}

function TajMahal(p: Place) {
  const minaret = (x: number) => (
    <g key={x} transform={`translate(${x} 0)`}>
      <path d="M-9-196H9L13 0h-26z" fill="#e6dccb" />
      <path d="M-14-196h28v8h-28zM-13-126h26v7h-26zM-14-62h28v7h-28z" fill="#bfae95" />
      <path d="M-11-196q0-24 11-32 11 8 11 32z" fill="#f7f0e2" />
    </g>
  );
  return (
    <g transform={placer(p)}>
      {[-190, 190].map(minaret)}
      <path d="M-130-130H130V-18H-130z" fill="#f7f0e2" />
      <path d="M50-130h80V-18H50z" fill="#ddd0ba" />
      <path d="M-46-160q-34-56 14-96 24-20 32-44 8 24 32 44 48 40 14 96z" fill="#f7f0e2" />
      <path d="M0-300q8 24 32 44 48 40 14 96H8q40-60-8-140z" fill="#ddd0ba" />
      <path d="M0-300v-26" stroke="#e8b84a" strokeWidth="6" />
      <path d="M-116-130q-10-26 16-46 26 20 16 46zM84-130q-10-26 16-46 26 20 16 46z" fill="#e6dccb" />
      <path d="M-40-160H40V-18h-80z" fill="#fffaf0" />
      <path d="M-24-18v-72q0-28 24-42 24 14 24 42v72z" fill="#8a7a9c" />
      {[-108, -72, 58, 94].map((x) => (
        <path key={x} d={`M${x}-26v-26q0-10 8-16 8 6 8 16v26zM${x}-80v-22q0-9 8-14 8 5 8 14v22z`} fill="#a797b0" />
      ))}
      <path d="M-210-18h420V0h-420z" fill="#cbbca3" />
    </g>
  );
}

function Colisee(p: Place) {
  return (
    <g transform={placer(p)}>
      <path d="M-180 0v-168q60-34 180-38l60 6v40l60 14v44l60 10V0z" fill="#d8b183" />
      <path d="M60 0v-160l60 14v44l60 10V0z" fill="#b88b5d" />
      {[0, 1, 2].flatMap((etage) =>
        tour(9).map((i) => {
          const x = -160 + i * 38;
          const y = -8 - etage * 54;
          if ((etage === 2 && x > 40) || (etage === 1 && x > 100)) return null;
          return <path key={`${etage}-${i}`} d={`M${x - 10} ${y}v-24a10 10 0 0 1 20 0v24z`} fill="#6e4a30" />;
        }),
      )}
      <path d="M-180-56H180M-180-110h304" stroke="#f0d3aa" strokeWidth="7" />
    </g>
  );
}

function Liberte(p: Place) {
  return (
    <g transform={placer(p)}>
      <path d="M-62 0l8-34h108l8 34zM-44-34l8-108h72l8 108z" fill="#c4a988" />
      <path d="M8-142h28l8 108H14z" fill="#a1866a" />
      <path d="M-34-142q4-90 6-128 4-34 28-34t28 34q4 40 8 128z" fill="#6fae9c" />
      <path d="M8-304q18 4 20 34 4 40 8 128H12z" fill="#4e8a7c" />
      <path d="M-16-280q-4 70-6 134M2-284q2 70 0 138" stroke="#4e8a7c" strokeWidth="5" fill="none" />
      <path d="M16-288L40-366l13 5-18 84z" fill="#6fae9c" />
      <path d="M36-374h24l-6 14H42z" fill="#e8b84a" />
      <path className={styles.scintille} d="M48-410q18 18 0 36-18-18 0-36z" fill="#ffb02e" />
      <path d="M-40-262l24-10 8 36-26 8z" fill="#f0e2c4" />
      <circle cy="-318" r="18" fill="#6fae9c" />
      <path d="M-20-328L-34-346-14-338-18-360-4-342 0-364 4-342 18-360 14-338 34-346 20-328z" fill="#8cc7b5" />
    </g>
  );
}

function Christ(p: Place) {
  return (
    <g transform={placer(p)}>
      <path d="M-190 0Q-120-60-80-150-50-214-20-220H20q36 10 62 82T190 0z" fill="#3f7d5c" />
      <path d="M20-220q36 10 62 82T190 0H60Q50-110 6-220z" fill="#2f6349" />
      <path d="M-18-220h36v-26h-36z" fill="#b8b0a2" />
      <path d="M-15-246l4-92h22l4 92z" fill="#d3c3a6" />
      <path d="M-96-346q50-6 80 0h32q30-6 80 0v12q-46 2-72 26h-48q-26-24-72-26z" fill="#d3c3a6" />
      <circle cy="-362" r="13" fill="#d3c3a6" />
      <path d="M2-246v-90h9l4 90z" fill="#a8957a" />
    </g>
  );
}

function Opera(p: Place) {
  const voile = (x: number, h: number) => (
    <g key={x} transform={`translate(${x} -34)`}>
      <path d={`M0 0Q4 ${-h * 0.8} ${h * 0.72} ${-h}Q${h * 0.86} ${-h * 0.4} ${h * 0.6} 0z`} fill="#fbf7ec" />
      <path d={`M${h * 0.72} ${-h}Q${h * 0.86} ${-h * 0.4} ${h * 0.6} 0H${h * 0.34}Q${h * 0.66} ${-h * 0.4} ${h * 0.72} ${-h}z`} fill="#d6cebd" />
    </g>
  );
  return (
    <g transform={placer(p)}>
      <path d="M-190-34H190L176 0h-352z" fill="#a9795c" />
      {[voile(-172, 96), voile(-116, 142), voile(-36, 168), voile(66, 118)]}
      <path d="M-184-18h368" stroke="#7c533c" strokeWidth="5" />
    </g>
  );
}

function Moai(p: Place) {
  return (
    <g transform={placer(p)}>
      <path d="M-46 0q-10-60 2-96l-4-24 6-70q38-22 78 0l8 66-6 26Q54-60 46 0z" fill="#8d8a84" />
      <path d="M12-202q14 2 24 12l8 66-6 26Q54-60 46 0H16q10-90-4-202z" fill="#6d6a66" />
      <path d="M-42-164q36-16 78 0v14q-20-8-34-4l8 48h-24l8-48q-18-4-36 4z" fill="#5b5855" />
      <path d="M-22-88h40v9h-40z" fill="#4c4947" />
    </g>
  );
}

function Torii(p: Place) {
  return (
    <g transform={placer(p)}>
      <path d="M-84 0l8-178h22L-58 0zM58 0l-4-178h22L84 0z" fill="#d2473c" />
      <path d="M70 0l-6-178h12L84 0z" fill="#a8332b" />
      <path d="M-104-146h208v18h-208zM-11-190h22v46h-22z" fill="#c23e34" />
      <path d="M-132-226q132 26 264 0l-8 34q-124 16-248 0z" fill="#d2473c" />
      <path d="M-138-238q138 28 276 0l-4 14q-134 26-268 0z" fill="#33303c" />
      <path d="M-90 0v-14h40V0zM50 0v-14h40V0z" fill="#33303c" />
    </g>
  );
}

function Avion() {
  return (
    <g className={styles.traverse} style={{ animationDuration: '48s', animationDelay: '-20s' }}>
      <g transform="translate(0 210) rotate(-6)">
        <path d="M-420 4H-96" className={styles.trait} strokeWidth="5" strokeDasharray="4 18" strokeLinecap="round" />
        <path d="M-80-6L-104-48h22L-52-12H60q34 2 40 14-6 12-40 12H-66q-14-6-14-20z" fill="#b9d0db" />
        <path d="M14 4L-34 62h24L52 4zM22-12L-8-46H8L50-12z" fill="#d2473c" />
        <path d="M-40-2h92" stroke="#3b7f9c" strokeWidth="5" strokeDasharray="7 8" />
        <path d="M74-10q18 2 22 10H76z" fill="#3b7f9c" />
      </g>
    </g>
  );
}

const Nuage = ({ x, y, taille }: { x: number; y: number; taille: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${taille})`}
    className={styles.cime}
    opacity="0.4"
    d="M-130 20q0-26 34-26 8-40 56-34 28-36 74-10 40-6 44 32 40 0 42 38z"
  />
);

/** Merveilles du monde : dix monuments au bord de la même eau, au coucher du soleil. */
export function FondMerveilles(): ReactNode {
  return (
    <>
      {/* Soleil et ses rayons */}
      <g transform="translate(800 560)">
        {tour(24).map((i) => {
          const a = (i * Math.PI) / 12;
          const point = (r: number, d: number) => `${rond(r * Math.cos(a + d))} ${rond(r * Math.sin(a + d))}`;
          return <path key={i} d={`M0 0L${point(1100, -0.055)}L${point(1100, 0.055)}z`} fill="#f7b45a" opacity="0.13" />;
        })}
        <circle r="300" fill="#f7b45a" opacity="0.3" />
        <circle r="225" fill="#f9c46b" />
      </g>
      <g className={styles.traverse} style={{ animationDuration: '190s', animationDelay: '-60s' }}>
        <Nuage x={0} y={150} taille={1.3} />
        <Nuage x={-420} y={330} taille={0.9} />
      </g>
      <g className={styles.traverse} style={{ animationDuration: '240s', animationDelay: '-190s' }}>
        <Nuage x={0} y={90} taille={1} />
      </g>
      <Avion />

      {/* Second plan */}
      <path className={styles.loin} d="M0 740Q180 640 400 700T800 690 1200 700 1600 640V1000H0z" />
      <Christ x={215} y={730} taille={1.15} />
      <Pyramides x={1130} y={735} taille={0.85} />
      <Colisee x={500} y={742} taille={0.75} />
      <BigBen x={1400} y={740} taille={1.05} />
      <path className={styles.milieu} d="M0 780Q260 700 560 740T1080 736 1600 730V1000H0z" />

      {/* Premier plan */}
      <TourEiffel x={740} y={840} taille={1.08} />
      <Liberte x={70} y={850} taille={1.15} />
      <TajMahal x={1055} y={850} taille={0.9} />
      <Torii x={440} y={858} taille={0.95} />
      <Moai x={1285} y={856} taille={0.72} />
      <Moai x={1346} y={860} taille={0.52} />
      <Opera x={1515} y={866} taille={0.72} />
      <path className={styles.pres} d="M0 850Q400 830 800 846T1600 850V1000H0z" />

      {/* Eau et reflets du soleil */}
      <path d="M0 900Q400 880 800 896T1600 894V1000H0z" fill="#4f93ad" />
      <path
        d="M690 916h220M730 938h140M660 960h280M740 982h120M120 930h120M330 965h90M1180 935h140M1420 968h110"
        stroke="#fbdc9a"
        strokeWidth="6"
        strokeLinecap="round"
        opacity="0.8"
      />
    </>
  );
}
