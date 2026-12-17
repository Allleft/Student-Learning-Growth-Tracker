<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { init, use, type ECharts } from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import { dimensions, labels, titles, type Dimension, type Phase } from '../../domain/assessment'
import { level, phaseNames, phases, type Observation } from '../../domain/analytics'
import { formatDate } from '../../fixtures/demo'
import { useReports } from '../../stores/reports'
use([LineChart, GridComponent, TooltipComponent, LegendComponent, SVGRenderer])
const props = defineProps<{ rows: Observation[] }>()
const r = useReports()
const host = ref<HTMLElement>()
let chart: ECharts | undefined
let resize: ResizeObserver | undefined
const lines = computed(() =>
  r.comparison
    ? phases.map((phase) => ({ phase, d: r.dimension, name: phaseNames[phase] }))
    : dimensions.map((d) => ({ phase: r.phase, d, name: titles[d] })),
)
function tip(row: Observation, d: Dimension, phase: Phase) {
  const v = level(row, phase, d)
  const actual = row[phase].actualNumber
  return (
    phaseNames[phase] +
    ' · ' +
    titles[d] +
    ' — ' +
    (v
      ? 'Level ' +
        v +
        ' · ' +
        labels[d][v] +
        (d === 'number' && actual ? ' · Actual Number ' + actual : '')
      : row.absent && phase === 'inClass'
        ? 'Excluded (absent)'
        : 'Not recorded')
  )
}
function render() {
  if (!chart || !host.value) return
  const narrow = host.value.clientWidth < 500
  chart.setOption(
    {
      animation: false,
      color: ['#18675b', '#2669b4', '#8551a4'],
      grid: { top: narrow ? 84 : 54, left: 32, right: 20, bottom: 38 },
      legend: {
        top: 5,
        itemGap: 18,
        textStyle: { color: '#314b45' },
        data: lines.value.map((x) => x.name),
      },
      tooltip: {
        trigger: 'axis',
        triggerOn: 'mousemove|click',
        confine: true,
        transitionDuration: 0,
        extraCssText: 'max-width: min(350px,85%);white-space:normal;overflow-wrap:anywhere;',
        formatter: (params: { dataIndex: number }[]) => {
          const row = props.rows[params[0]?.dataIndex ?? -1]
          const el = document.createElement('div')
          if (!row) return el
          el.className = 'chart-tip'
          el.style.cssText = 'white-space:pre-wrap;font:12px/1.6 Segoe UI,sans-serif'
          el.textContent = [
            'Lesson ' + row.lesson.number + ' — ' + row.lesson.topic,
            formatDate(row.lesson.date),
            row.absent ? 'Absent in class' : 'No absence marked',
            ...lines.value.map((x) => tip(row, x.d, x.phase)),
          ].join('\n')
          return el
        },
      },
      xAxis: {
        type: 'category',
        boundaryGap: true,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#c2d0cc' } },
        axisLabel: { color: '#51645f', hideOverlap: true },
        data: props.rows.map((x) => 'T' + x.lesson.term + ' · L' + x.lesson.number),
      },
      yAxis: {
        type: 'value',
        min: 1,
        max: 5,
        interval: 1,
        axisLabel: { color: '#51645f' },
        splitLine: { lineStyle: { color: '#e1eae6' } },
      },
      series: lines.value.map(({ phase, d, name }, i) => ({
        name,
        type: 'line',
        symbol: ['circle', 'rect', 'diamond'][i],
        symbolSize: 10,
        showAllSymbol: true,
        smooth: false,
        connectNulls: false,
        lineStyle: { type: r.comparison && i === 1 ? 'dashed' : 'solid', width: 2.5 },
        data: props.rows.map((row) => level(row, phase, d)),
      })),
    },
    true,
  )
}
function fit() {
  if (!host.value?.clientWidth || !host.value.clientHeight) return
  if (!chart) {
    chart = init(host.value, undefined, { renderer: 'svg' })
    chart.on('click', (params) => {
      const row = props.rows[params.dataIndex],
        line = lines.value[params.seriesIndex ?? -1]
      if (
        params.componentType === 'series' &&
        row &&
        line &&
        level(row, line.phase, line.d) !== null
      )
        r.open(row, line.phase)
    })
    render()
  } else if (
    chart.getWidth() !== host.value.clientWidth ||
    chart.getHeight() !== host.value.clientHeight
  ) {
    chart.resize()
    render()
  }
}
watch([() => props.rows, lines], render, { flush: 'post' })
onMounted(() => {
  fit()
  resize = new ResizeObserver(fit)
  resize.observe(host.value!)
})
onBeforeUnmount(() => {
  resize?.disconnect()
  chart?.dispose()
  chart = undefined
})
</script>
<template>
  <div
    ref="host"
    class="trend-chart"
    role="img"
    aria-label="Learning Trends, levels 1 to 5 by lesson. Select Table for accessible values and assessment links."
  ></div>
</template>
