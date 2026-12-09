<script module lang="ts">
  // Fingertip position in the square avatar stage, including the outline.
  export const leftPointingFingertip = { y: 700 / 1024 };
</script>

<svg viewBox="0 0 1024 1024" aria-hidden="true">
  <g transform="translate(1024 0) scale(-1 1)"
    stroke="#321b10" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">
    <path fill="#754628" d="M 648 746 Q 649 730 664 724 L 805 690 L 829 712 L 675 763 Q 657 771 648 746 Z" />
    <path fill="#c2533b" d="M 803 692 Q 813 678 828 679 L 850 679 Q 866 679 878 691 L 944 691 Q 956 691 956 700 Q 956 709 944 709 L 887 709 Q 889 719 880 725 Q 881 738 869 742 L 838 742 Q 821 742 814 729 L 804 712 Q 798 699 803 692 Z" />
    <path fill="none" stroke="#8a3627" stroke-width="4" d="M 852 710 Q 864 718 880 717 M 846 723 Q 858 730 874 730" />
  </g>
</svg>

<style>
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>
