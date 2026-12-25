import styles from "./building-poster.module.css";

// Drawing of the building, shown until the 3D scene is running and instead of it
// where WebGL is missing. The paths were projected from the model itself, which
// is why nobody should edit them by hand; `building-poster.module.css` colours
// them from the theme and lifts the floors when one is open.
export function BuildingPoster() {
  return (
    <svg className={styles.drawing} viewBox="-390 -640 780 820" role="img" aria-label="Drawing of a four-storey building, cut away so the rooms are visible">
        <g>
          <ellipse className="wall s" cx="0" cy="22.6" rx="372" ry="124.1"/>
          <ellipse className="wall t" cx="0" cy="0" rx="372" ry="124.1"/>
          <ellipse className="road" cx="0" cy="0" rx="348" ry="116.1"/>
          <ellipse className="mint" cx="0" cy="0" rx="300" ry="100"/>
          <path className="line" d="M286 -15.7v-36.4"/><circle className="leaf f" cx="286" cy="-67.7" r="26"/><circle className="leaf t" cx="276.9" cy="-75.5" r="15.6"/>
          <path className="line" d="M204.1 -57.4v-33.6"/><circle className="leaf f" cx="204.1" cy="-105.4" r="24"/><circle className="leaf t" cx="195.7" cy="-112.6" r="14.4"/>
          <path className="line" d="M93.6 -86.2v-36.4"/><circle className="leaf f" cx="93.6" cy="-138.2" r="26"/><circle className="leaf t" cx="84.5" cy="-146" r="15.6"/>
          <path className="line" d="M160.8 68.3v-30.8"/><circle className="leaf f" cx="160.8" cy="24.3" r="22"/><circle className="leaf t" cx="153.1" cy="17.7" r="13.2"/>
          <path className="line" d="M207.5 46.5v-25.2"/><circle className="leaf f" cx="207.5" cy="10.5" r="18"/><circle className="leaf t" cx="201.2" cy="5.1" r="10.8"/>
          <path className="steel" d="M-265.8 -31.3V-544.2M-239.8 -31.3V-544.2M-265.8 -31.3l26-26M-239.8 -31.3l-26-26M-265.8 -57.3l26-26M-239.8 -57.3l-26-26M-265.8 -83.3l26-26M-239.8 -83.3l-26-26M-265.8 -109.3l26-26M-239.8 -109.3l-26-26M-265.8 -135.3l26-26M-239.8 -135.3l-26-26M-265.8 -161.3l26-26M-239.8 -161.3l-26-26M-265.8 -187.3l26-26M-239.8 -187.3l-26-26M-265.8 -213.3l26-26M-239.8 -213.3l-26-26M-265.8 -239.3l26-26M-239.8 -239.3l-26-26M-265.8 -265.3l26-26M-239.8 -265.3l-26-26M-265.8 -291.3l26-26M-239.8 -291.3l-26-26M-265.8 -317.3l26-26M-239.8 -317.3l-26-26M-265.8 -343.3l26-26M-239.8 -343.3l-26-26M-265.8 -369.3l26-26M-239.8 -369.3l-26-26M-265.8 -395.3l26-26M-239.8 -395.3l-26-26M-265.8 -421.3l26-26M-239.8 -421.3l-26-26M-265.8 -447.3l26-26M-239.8 -447.3l-26-26M-265.8 -473.3l26-26M-239.8 -473.3l-26-26M-265.8 -499.3l26-26M-239.8 -499.3l-26-26"/>
        </g>
        <g className="p0">
          <path className="slab f" d="M-229.7 -0.7L31.9 75.9L31.9 64.6L-229.7 -12Z"/>
          <path className="slab s" d="M31.9 75.9L229.7 0.7L229.7 -10.7L31.9 64.6Z"/>
          <path className="wood" d="M-31.9 -87.2L229.7 -10.7L31.9 64.6L-229.7 -12Z"/>
          <path className="wall f" d="M-31.4 -84.4L221.3 -10.5L221.3 -112.3L-31.4 -186.2Z"/>
          <path className="wall s" d="M-31.4 -84.4L-221.3 -12.2L-221.3 -114L-31.4 -186.2Z"/>
          <path className="glass" d="M-44.5 -105.7L-70.9 -95.7L-70.9 -156L-44.5 -166.1ZM-78.8 -92.7L-105.2 -82.7L-105.2 -143L-78.8 -153ZM-113.1 -79.7L-139.5 -69.6L-139.5 -130L-113.1 -140ZM-147.4 -66.6L-173.8 -56.6L-173.8 -116.9L-147.4 -127ZM-181.7 -53.6L-208.1 -43.6L-208.1 -103.9L-181.7 -113.9ZM176.1 -50.1L206.2 -41.3L206.2 -101.6L176.1 -110.4Z"/>
          <path className="wall t" d="M-23.9 -154.3L150.6 -103.2L134.7 -97.2L-39.7 -148.2Z"/>
          <path className="wall f" d="M-39.7 -69.1L134.7 -18L134.7 -97.2L-39.7 -148.2Z"/>
          <path className="wall s" d="M134.7 -18L150.6 -24.1L150.6 -103.2L134.7 -97.2Z"/>
          <path className="blue t" d="M-33.9 -78.5L-21.9 -75L-21.9 -90.1L-33.9 -93.6ZM14.2 -64.4L26.2 -60.9L26.2 -76L14.2 -79.5ZM38.2 -57.4L50.3 -53.9L50.3 -69L38.2 -72.5ZM86.4 -43.3L98.4 -39.8L98.4 -54.9L86.4 -58.4ZM110.4 -36.3L122.4 -32.8L122.4 -47.9L110.4 -51.4ZM-33.9 -103L-21.9 -99.5L-21.9 -114.6L-33.9 -118.1ZM14.2 -88.9L26.2 -85.4L26.2 -100.5L14.2 -104ZM38.2 -81.9L50.3 -78.4L50.3 -93.5L38.2 -97ZM86.4 -67.8L98.4 -64.3L98.4 -79.4L86.4 -82.9ZM110.4 -60.8L122.4 -57.3L122.4 -72.4L110.4 -75.9ZM-33.9 -127.5L-21.9 -124L-21.9 -139.1L-33.9 -142.6ZM14.2 -113.5L26.2 -109.9L26.2 -125L14.2 -128.5ZM38.2 -106.4L50.3 -102.9L50.3 -118L38.2 -121.5ZM86.4 -92.3L98.4 -88.8L98.4 -103.9L86.4 -107.4ZM110.4 -85.3L122.4 -81.8L122.4 -96.9L110.4 -100.4Z"/>
          <path className="blue t" d="M25.7 -21.6q0-34 12-40q12 6 12 40q-12 6-24 0Z"/><circle className="peg" cx="37.7" cy="-69.6" r="11"/>
          <path className="slate t" d="M-39.4 -60.1L-35.8 -59L-88.5 -39L-92.1 -40Z"/>
          <path className="slate f" d="M-92.1 -9.9L-88.5 -8.8L-88.5 -39L-92.1 -40Z"/>
          <path className="slate s" d="M-88.5 -8.8L-35.8 -28.9L-35.8 -59L-88.5 -39Z"/>
          <path className="slate t" d="M65.9 -29.3L69.5 -28.3L16.7 -8.2L13.1 -9.3Z"/>
          <path className="slate f" d="M13.1 20.9L16.7 22L16.7 -8.2L13.1 -9.3Z"/>
          <path className="slate s" d="M16.7 22L69.5 1.9L69.5 -28.3L16.7 -8.2Z"/>
          <path className="timber t" d="M-45.8 -70.1L86.5 -31.4L23.2 -7.3L-109.1 -46Z"/>
          <path className="timber f" d="M-109.1 -42.2L23.2 -3.5L23.2 -7.3L-109.1 -46Z"/>
          <path className="timber s" d="M23.2 -3.5L86.5 -27.6L86.5 -31.4L23.2 -7.3Z"/>
          <path className="blue t" d="M-40.6 -65.3L55.7 -37.2L5.5 -18.1L-90.7 -46.3Z"/>
          <path className="plan" d="M-36.5 -59.2L20.7 -42.5L-13.6 -29.4L-70.7 -46.2ZM-9.4 -51.3L-43.7 -38.2L-25.2 -45.3L4.9 -36.5Z"/>
          <path className="wall t" d="M212.8 -114.8L221.3 -112.3L213.9 -109.5L205.4 -111.9Z"/>
          <path className="wall f" d="M205.4 -10.1L213.9 -7.7L213.9 -109.5L205.4 -111.9Z"/>
          <path className="wall s" d="M213.9 -7.7L221.3 -10.5L221.3 -112.3L213.9 -109.5Z"/>
          <path className="wall t" d="M-213.9 -116.8L-205.4 -114.3L-212.8 -111.5L-221.3 -114Z"/>
          <path className="wall f" d="M-221.3 -12.2L-212.8 -9.7L-212.8 -111.5L-221.3 -114Z"/>
          <path className="wall s" d="M-212.8 -9.7L-205.4 -12.5L-205.4 -114.3L-212.8 -111.5Z"/>
          <path className="wall t" d="M30.3 -45.4L38.7 -42.9L31.4 -40.1L22.9 -42.5Z"/>
          <path className="wall f" d="M22.9 59.3L31.4 61.7L31.4 -40.1L22.9 -42.5Z"/>
          <path className="wall s" d="M31.4 61.7L38.7 58.9L38.7 -42.9L31.4 -40.1Z"/>
        </g>
        <g className="p1">
          <path className="slab f" d="M-229.7 -113.8L31.9 -37.3L31.9 -48.6L-229.7 -125.1Z"/>
          <path className="slab s" d="M31.9 -37.3L229.7 -112.5L229.7 -123.8L31.9 -48.6Z"/>
          <path className="carpet" d="M-31.9 -200.3L229.7 -123.8L31.9 -48.6L-229.7 -125.1Z"/>
          <path className="wall f" d="M-31.4 -197.5L221.3 -123.6L221.3 -225.4L-31.4 -299.3Z"/>
          <path className="wall s" d="M-31.4 -197.5L-221.3 -125.3L-221.3 -227.1L-31.4 -299.3Z"/>
          <path className="glass" d="M-44.5 -218.9L-70.9 -208.8L-70.9 -269.2L-44.5 -279.2ZM-78.8 -205.8L-105.2 -195.8L-105.2 -256.1L-78.8 -266.2ZM-113.1 -192.8L-139.5 -182.8L-139.5 -243.1L-113.1 -253.1ZM-147.4 -179.8L-173.8 -169.7L-173.8 -230.1L-147.4 -240.1ZM-181.7 -166.7L-208.1 -156.7L-208.1 -217L-181.7 -227.1ZM-19.3 -220.4L10.7 -211.6L10.7 -271.9L-19.3 -280.7ZM137.1 -174.6L167.1 -165.8L167.1 -226.2L137.1 -235ZM176.1 -163.2L206.2 -154.4L206.2 -214.7L176.1 -223.5Z"/>
          <path className="slate f" d="M35.2 -212.1L122.4 -186.6L122.4 -241.3L35.2 -266.8Z"/>
          <path className="sky" d="M38.2 -215L119.4 -191.2L119.4 -238.4L38.2 -262.1Z"/>
          <path className="slate t" d="M-120.7 -143.8q0-34 12-40q12 6 12 40q-12 6-24 0Z"/><circle className="peg" cx="-108.7" cy="-191.8" r="11"/>
          <path className="metal t" d="M-38.3 -142.8q0-34 12-40q12 6 12 40q-12 6-24 0Z"/><circle className="peg" cx="-26.3" cy="-190.8" r="11"/>
          <path className="leaf t" d="M15.9 -126.9q0-34 12-40q12 6 12 40q-12 6-24 0Z"/><circle className="peg" cx="27.9" cy="-174.9" r="11"/>
          <path className="slate t" d="M-56.4 -165.7L-50.4 -163.9L-76.8 -153.9L-82.8 -155.6Z"/>
          <path className="slate f" d="M-82.8 -127.4L-76.8 -125.6L-76.8 -153.9L-82.8 -155.6Z"/>
          <path className="slate s" d="M-76.8 -125.6L-50.4 -135.6L-50.4 -163.9L-76.8 -153.9Z"/>
          <path className="slate t" d="M21.8 -142.8L27.8 -141L1.4 -131L-4.6 -132.8Z"/>
          <path className="slate f" d="M-4.6 -104.5L1.4 -102.7L1.4 -131L-4.6 -132.8Z"/>
          <path className="slate s" d="M1.4 -102.7L27.8 -112.8L27.8 -141L1.4 -131Z"/>
          <path className="wall t" d="M-72.7 -180.8L59.6 -142.1L14.8 -125.1L-117.6 -163.8Z"/>
          <path className="wall f" d="M-117.6 -160L14.8 -121.3L14.8 -125.1L-117.6 -163.8Z"/>
          <path className="wall s" d="M14.8 -121.3L59.6 -138.3L59.6 -142.1L14.8 -125.1Z"/>
          <path className="blue t" d="M-101.1 -138.3L-86 -133.9L-99.2 -128.8L-114.2 -133.2Z"/>
          <path className="blue f" d="M-114.2 -114.4L-99.2 -110L-99.2 -128.8L-114.2 -133.2Z"/>
          <path className="blue s" d="M-99.2 -110L-86 -115L-86 -133.9L-99.2 -128.8Z"/>
          <path className="blue t" d="M-46.9 -122.4L-31.9 -118L-45.1 -113L-60.1 -117.4Z"/>
          <path className="blue f" d="M-60.1 -98.6L-45.1 -94.2L-45.1 -113L-60.1 -117.4Z"/>
          <path className="blue s" d="M-45.1 -94.2L-31.9 -99.2L-31.9 -118L-45.1 -113Z"/>
          <path className="blue t" d="M66.9 -97.8q0-34 12-40q12 6 12 40q-12 6-24 0Z"/><circle className="peg" cx="78.9" cy="-145.8" r="11"/>
          <path className="wall t" d="M212.8 -227.9L221.3 -225.4L213.9 -222.6L205.4 -225.1Z"/>
          <path className="wall f" d="M205.4 -123.3L213.9 -120.8L213.9 -222.6L205.4 -225.1Z"/>
          <path className="wall s" d="M213.9 -120.8L221.3 -123.6L221.3 -225.4L213.9 -222.6Z"/>
          <path className="wall t" d="M-213.9 -229.9L-205.4 -227.4L-212.8 -224.6L-221.3 -227.1Z"/>
          <path className="wall f" d="M-221.3 -125.3L-212.8 -122.8L-212.8 -224.6L-221.3 -227.1Z"/>
          <path className="wall s" d="M-212.8 -122.8L-205.4 -125.6L-205.4 -227.4L-212.8 -224.6Z"/>
          <path className="wall t" d="M30.3 -158.5L38.7 -156L31.4 -153.2L22.9 -155.7Z"/>
          <path className="wall f" d="M22.9 -53.9L31.4 -51.4L31.4 -153.2L22.9 -155.7Z"/>
          <path className="wall s" d="M31.4 -51.4L38.7 -54.2L38.7 -156L31.4 -153.2Z"/>
        </g>
        <g className="p2">
          <path className="slab f" d="M-229.7 -226.9L31.9 -150.4L31.9 -161.7L-229.7 -238.2Z"/>
          <path className="slab s" d="M31.9 -150.4L229.7 -225.6L229.7 -236.9L31.9 -161.7Z"/>
          <path className="site" d="M-31.9 -313.4L229.7 -236.9L31.9 -161.7L-229.7 -238.2Z"/>
          <path className="wall f" d="M-31.4 -310.6L221.3 -236.7L221.3 -338.6L-31.4 -412.4Z"/>
          <path className="wall s" d="M-31.4 -310.6L-221.3 -238.4L-221.3 -340.2L-31.4 -412.4Z"/>
          <path className="glass" d="M-44.5 -332L-70.9 -322L-70.9 -382.3L-44.5 -392.3ZM-78.8 -319L-105.2 -308.9L-105.2 -369.3L-78.8 -379.3ZM-113.1 -305.9L-139.5 -295.9L-139.5 -356.2L-113.1 -366.3ZM-147.4 -292.9L-173.8 -282.9L-173.8 -343.2L-147.4 -353.2ZM-181.7 -279.9L-208.1 -269.8L-208.1 -330.2L-181.7 -340.2ZM58.9 -310.6L88.9 -301.8L88.9 -362.2L58.9 -371ZM98 -299.2L128 -290.4L128 -350.7L98 -359.5Z"/>
          <path className="slate t" d="M-73.4 -295L-67.4 -293.2L-107 -278.2L-113 -279.9Z"/>
          <path className="slate f" d="M-113 -257.3L-107 -255.6L-107 -278.2L-113 -279.9Z"/>
          <path className="slate s" d="M-107 -255.6L-67.4 -270.6L-67.4 -293.2L-107 -278.2Z"/>
          <path className="slate t" d="M107 -242.2L113 -240.5L73.4 -225.4L67.4 -227.2Z"/>
          <path className="slate f" d="M67.4 -204.5L73.4 -202.8L73.4 -225.4L67.4 -227.2Z"/>
          <path className="slate s" d="M73.4 -202.8L113 -217.8L113 -240.5L73.4 -225.4Z"/>
          <path className="timber t" d="M-81.7 -305.5L131.8 -243L81.7 -224L-131.8 -286.4Z"/>
          <path className="timber f" d="M-131.8 -281.9L81.7 -219.4L81.7 -224L-131.8 -286.4Z"/>
          <path className="timber s" d="M81.7 -219.4L131.8 -238.5L131.8 -243L81.7 -224Z"/>
          <path className="metal t" d="M-71.4 -311.3L-35.3 -300.8L-66.9 -288.7L-103 -299.3Z"/>
          <path className="metal f" d="M-103 -284.2L-66.9 -273.7L-66.9 -288.7L-103 -299.3Z"/>
          <path className="metal s" d="M-66.9 -273.7L-35.3 -285.7L-35.3 -300.8L-66.9 -288.7Z"/>
          <path className="blue t" d="M-71.4 -334L-35.3 -323.4L-66.9 -311.4L-103 -321.9Z"/>
          <path className="blue f" d="M-103 -299.3L-66.9 -288.7L-66.9 -311.4L-103 -321.9Z"/>
          <path className="blue s" d="M-66.9 -288.7L-35.3 -300.8L-35.3 -323.4L-66.9 -311.4Z"/>
          <path className="metal t" d="M-2.2 -291.1L33.9 -280.5L2.2 -268.5L-33.9 -279.1Z"/>
          <path className="metal f" d="M-33.9 -264L2.2 -253.4L2.2 -268.5L-33.9 -279.1Z"/>
          <path className="metal s" d="M2.2 -253.4L33.9 -265.5L33.9 -280.5L2.2 -268.5Z"/>
          <path className="sky2 t" d="M-2.2 -321.3L33.9 -310.7L2.2 -298.7L-33.9 -309.2Z"/>
          <path className="sky2 f" d="M-33.9 -279.1L2.2 -268.5L2.2 -298.7L-33.9 -309.2Z"/>
          <path className="sky2 s" d="M2.2 -268.5L33.9 -280.5L33.9 -310.7L2.2 -298.7Z"/>
          <path className="metal t" d="M66.9 -270.9L103 -260.3L71.4 -248.3L35.3 -258.8Z"/>
          <path className="metal f" d="M35.3 -243.8L71.4 -233.2L71.4 -248.3L35.3 -258.8Z"/>
          <path className="metal s" d="M71.4 -233.2L103 -245.2L103 -260.3L71.4 -248.3Z"/>
          <path className="sky2 t" d="M66.9 -308.6L103 -298L71.4 -286L35.3 -296.5Z"/>
          <path className="sky2 f" d="M35.3 -258.8L71.4 -248.3L71.4 -286L35.3 -296.5Z"/>
          <path className="sky2 s" d="M71.4 -248.3L103 -260.3L103 -298L71.4 -286Z"/>
          <path className="gap t" d="M-129.4 -274.2L-93.3 -263.6L-125 -251.6L-161.1 -262.2Z"/>
          <path className="gap f" d="M-161.1 -238.8L-125 -228.2L-125 -251.6L-161.1 -262.2Z"/>
          <path className="gap s" d="M-125 -228.2L-93.3 -240.3L-93.3 -263.6L-125 -251.6Z"/>
          <path className="gap t" d="M-60.2 -244.2L-24.2 -233.6L-55.8 -221.6L-91.9 -232.1Z"/>
          <path className="gap f" d="M-91.9 -218.5L-55.8 -208L-55.8 -221.6L-91.9 -232.1Z"/>
          <path className="gap s" d="M-55.8 -208L-24.2 -220L-24.2 -233.6L-55.8 -221.6Z"/>
          <path className="blue t" d="M-43.7 -197.2q0-34 12-40q12 6 12 40q-12 6-24 0Z"/><circle className="peg" cx="-31.7" cy="-245.2" r="11"/>
          <path className="wall t" d="M212.8 -341L221.3 -338.6L213.9 -335.7L205.4 -338.2Z"/>
          <path className="wall f" d="M205.4 -236.4L213.9 -233.9L213.9 -335.7L205.4 -338.2Z"/>
          <path className="wall s" d="M213.9 -233.9L221.3 -236.7L221.3 -338.6L213.9 -335.7Z"/>
          <path className="wall t" d="M-213.9 -343L-205.4 -340.6L-212.8 -337.8L-221.3 -340.2Z"/>
          <path className="wall f" d="M-221.3 -238.4L-212.8 -236L-212.8 -337.8L-221.3 -340.2Z"/>
          <path className="wall s" d="M-212.8 -236L-205.4 -238.8L-205.4 -340.6L-212.8 -337.8Z"/>
          <path className="wall t" d="M30.3 -271.6L38.7 -269.2L31.4 -266.3L22.9 -268.8Z"/>
          <path className="wall f" d="M22.9 -167L31.4 -164.5L31.4 -266.3L22.9 -268.8Z"/>
          <path className="wall s" d="M31.4 -164.5L38.7 -167.3L38.7 -269.2L31.4 -266.3Z"/>
        </g>
        <g className="p3">
          <path className="slab f" d="M-229.7 -340L31.9 -263.5L31.9 -274.8L-229.7 -351.4Z"/>
          <path className="slab s" d="M31.9 -263.5L229.7 -338.7L229.7 -350.1L31.9 -274.8Z"/>
          <path className="mint" d="M-31.9 -426.6L229.7 -350.1L31.9 -274.8L-229.7 -351.4Z"/>
          <path className="wall t" d="M10.2 -424.1L172.6 -376.6L154.1 -369.6L-8.3 -417.1Z"/>
          <path className="wall f" d="M-8.3 -400.2L154.1 -352.7L154.1 -369.6L-8.3 -417.1Z"/>
          <path className="wall s" d="M154.1 -352.7L172.6 -359.7L172.6 -376.6L154.1 -369.6Z"/>
          <path className="wall t" d="M-52.1 -430.8L-28 -423.8L-138.8 -381.7L-162.9 -388.7Z"/>
          <path className="wall f" d="M-162.9 -371.7L-138.8 -364.7L-138.8 -381.7L-162.9 -388.7Z"/>
          <path className="wall s" d="M-138.8 -364.7L-28 -406.8L-28 -423.8L-138.8 -381.7Z"/>
          <path className="line" d="M7 -418.9v-12.6"/><circle className="leaf f" cx="7" cy="-436.9" r="9"/><circle className="leaf t" cx="3.8" cy="-439.6" r="5.4"/>
          <path className="line" d="M28 -412.7v-12.6"/><circle className="leaf f" cx="28" cy="-430.7" r="9"/><circle className="leaf t" cx="24.9" cy="-433.4" r="5.4"/>
          <path className="line" d="M49.1 -406.6v-12.6"/><circle className="leaf f" cx="49.1" cy="-424.6" r="9"/><circle className="leaf t" cx="45.9" cy="-427.3" r="5.4"/>
          <path className="line" d="M70.1 -400.4v-12.6"/><circle className="leaf f" cx="70.1" cy="-418.4" r="9"/><circle className="leaf t" cx="67" cy="-421.1" r="5.4"/>
          <path className="line" d="M91.2 -394.2v-12.6"/><circle className="leaf f" cx="91.2" cy="-412.2" r="9"/><circle className="leaf t" cx="88" cy="-414.9" r="5.4"/>
          <path className="line" d="M112.2 -388.1v-12.6"/><circle className="leaf f" cx="112.2" cy="-406.1" r="9"/><circle className="leaf t" cx="109.1" cy="-408.8" r="5.4"/>
          <path className="line" d="M133.3 -381.9v-12.6"/><circle className="leaf f" cx="133.3" cy="-399.9" r="9"/><circle className="leaf t" cx="130.1" cy="-402.6" r="5.4"/>
          <path className="line" d="M154.3 -375.8v-12.6"/><circle className="leaf f" cx="154.3" cy="-393.8" r="9"/><circle className="leaf t" cx="151.2" cy="-396.5" r="5.4"/>
          <path className="line" d="M-174.2 -368.6v-33.6"/><circle className="leaf f" cx="-174.2" cy="-416.6" r="24"/><circle className="leaf t" cx="-182.6" cy="-423.8" r="14.4"/>
          <path className="line" d="M178.7 -349.9v-36.4"/><circle className="leaf f" cx="178.7" cy="-401.9" r="26"/><circle className="leaf t" cx="169.6" cy="-409.7" r="15.6"/>
          <path className="metal t" d="M-25.8 -452.6L-21 -451.2L-25.2 -449.6L-30 -451Z"/>
          <path className="metal f" d="M-30 -379.4L-25.2 -377.9L-25.2 -449.6L-30 -451Z"/>
          <path className="metal s" d="M-25.2 -377.9L-21 -379.5L-21 -451.2L-25.2 -449.6Z"/>
          <path className="metal t" d="M97.5 -416.5L102.3 -415.1L98.1 -413.5L93.3 -414.9Z"/>
          <path className="metal f" d="M93.3 -343.3L98.1 -341.9L98.1 -413.5L93.3 -414.9Z"/>
          <path className="metal s" d="M98.1 -341.9L102.3 -343.5L102.3 -415.1L98.1 -413.5Z"/>
          <path className="metal t" d="M-94.4 -426.5L-89.5 -425.1L-93.8 -423.5L-98.6 -424.9Z"/>
          <path className="metal f" d="M-98.6 -353.3L-93.8 -351.9L-93.8 -423.5L-98.6 -424.9Z"/>
          <path className="metal s" d="M-93.8 -351.9L-89.5 -353.5L-89.5 -425.1L-93.8 -423.5Z"/>
          <path className="metal t" d="M28.9 -390.5L33.7 -389.1L29.5 -387.5L24.7 -388.9Z"/>
          <path className="metal f" d="M24.7 -317.2L29.5 -315.8L29.5 -387.5L24.7 -388.9Z"/>
          <path className="metal s" d="M29.5 -315.8L33.7 -317.4L33.7 -389.1L29.5 -387.5Z"/>
          <path className="metal t" d="M-24.9 -456.1L101.4 -419.2L97.2 -417.6L-29.1 -454.5Z"/>
          <path className="metal f" d="M-29.1 -447L97.2 -410L97.2 -417.6L-29.1 -454.5Z"/>
          <path className="metal s" d="M97.2 -410L101.4 -411.6L101.4 -419.2L97.2 -417.6Z"/>
          <path className="metal t" d="M-27.9 -455.6L-23.1 -454.2L-91.7 -428.1L-96.5 -429.5Z"/>
          <path className="metal f" d="M-96.5 -422L-91.7 -420.6L-91.7 -428.1L-96.5 -429.5Z"/>
          <path className="metal s" d="M-91.7 -420.6L-23.1 -446.6L-23.1 -454.2L-91.7 -428.1Z"/>
          <path className="metal t" d="M95.4 -419.5L100.2 -418.1L31.6 -392L26.8 -393.4Z"/>
          <path className="metal f" d="M26.8 -385.9L31.6 -384.5L31.6 -392L26.8 -393.4Z"/>
          <path className="metal s" d="M31.6 -384.5L100.2 -410.6L100.2 -418.1L31.6 -392Z"/>
          <path className="blue t" d="M-94.4 -468.4L34.9 -430.6L29.6 -428.6L-99.7 -466.4Z"/>
          <path className="blue f" d="M-99.7 -455.1L29.6 -417.2L29.6 -428.6L-99.7 -466.4Z"/>
          <path className="blue s" d="M29.6 -417.2L34.9 -419.3L34.9 -430.6L29.6 -428.6Z"/>
          <path className="blue t" d="M-5.8 -304.5q0-34 12-40q12 6 12 40q-12 6-24 0Z"/><circle className="peg" cx="6.2" cy="-352.5" r="11"/>
          <path className="leaf t" d="M-43.7 -310.3q0-34 12-40q12 6 12 40q-12 6-24 0Z"/><circle className="peg" cx="-31.7" cy="-358.3" r="11"/>
          <path className="steel" d="M-344.5 -563.9L34.5 -481.5l0-14L-252.8 -566.2M-252.8 -544.2L-252.8 -597"/><path className="line" d="M-344.5 -563.9L-252.8 -597L34.5 -481.5M-32.4 -497.5L-32.4 -482.4L-82 -463M-32.4 -482.4L17.2 -434"/>
        </g>
      </svg>
  );
}
