import gsap from "gsap";
import {
  ScrollTrigger,
  Draggable,
  TextPlugin,
  MotionPathPlugin
} from "gsap/all";

gsap.registerPlugin(
  ScrollTrigger,
  Draggable,
  TextPlugin,
  MotionPathPlugin
);

export { gsap, ScrollTrigger, Draggable, TextPlugin, MotionPathPlugin };
