// The grid is triangulated along NE–SW. Areas are in m², and only the
// perimeter has receiver -1. Locked beds already descend to the perimeter.
export function erode(heights, width, stride, hardness, fixed, margin) {
  const count = heights.length
  const edges = [-width, width, -1, 1, 1 - width, width - 1]
  // Distribute contributing area over all downslope neighbours on the
  // raster. A separate receiver on a true mesh edge certifies drainage.
  const raster = [...edges, width+1, -width-1]
  const weights = new Float64Array(8)
  const area = new Float64Array(count)
  const receiver = new Int32Array(count)
  const order = new Int32Array(count)
  const seen = new Uint8Array(count)
  const heap = new Int32Array(count)
  let size = 0

  function push(i) {
    seen[i] = 1
    let k = size++
    while (k > 0) {
      const parent = (k - 1) >> 1
      if (heights[heap[parent]] <= heights[i]) break
      heap[k] = heap[parent]
      k = parent
    }
    heap[k] = i
  }

  function pop() {
    const i = heap[0], tail = heap[--size]
    let k = 0
    while (2 * k + 1 < size) {
      let child = 2 * k + 1
      if (child + 1 < size && heights[heap[child + 1]] < heights[heap[child]]) child++
      if (heights[tail] <= heights[heap[child]]) break
      heap[k] = heap[child]
      k = child
    }
    heap[k] = tail
    return i
  }

  function route() {
    for(let i=0;i<count;i++) heights[i]=Math.max(heights[i],margin[i])
    seen.fill(0)
    receiver.fill(-1)
    area.fill(stride * stride)
    for (let i = 0; i < count; i++) {
      if (i < width || i >= count - width || i % width === 0 || i % width === width - 1) push(i)
    }

    // Priority-Flood. The first visited neighbour is the lowest spill point.
    // A small positive grade keeps filled depressions draining in Float32.
    let n = 0
    while (size) {
      const i = pop()
      order[n++] = i
      for (let e = 0; e < 6; e++) {
        const j = i + edges[e]
        // Wrapped indices land on the already seeded perimeter.
        if (seen[j] !== 0) continue
        if (!fixed[j] && heights[j] <= heights[i]) heights[j] = heights[i] + 0.002 * stride
        push(j)
      }
    }

    // Choose the steepest triangle edge, accounting for diagonal length.
    // Reverse flood order gives each node all its runoff before it drains.
    for (let k = count - 1; k >= 0; k--) {
      const i = order[k]
      if (i < width || i >= count - width || i % width === 0 || i % width === width - 1) continue
      let best = 0, down = -1
      for (let e = 0; e < 6; e++) {
        const j = i + edges[e]
        const drop = (heights[i] - heights[j]) * (e < 4 ? 1 : Math.SQRT1_2)
        if (drop > best) {
          down = j
          best = drop
        }
      }
      if (down < 0) throw new Error('Locked creek bed has no lower neighbour at vertex ' + i)
      receiver[i] = down
      let sum=0
      for(let e=0;e<8;e++){
        const fall=Math.max(0,heights[i]-heights[i+raster[e]])
        sum+=weights[e]=fall*fall*(e<4?1:.5)
      }
      for(let e=0;e<8;e++)area[i+raster[e]]+=area[i]*weights[e]/sum
    }
  }

  const cut = new Float64Array(count), bank = new Float64Array(count)
  route()
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < count; i++) {
      const j = receiver[i]
      if (j < 0 || fixed[i]) continue
      const length = stride * (Math.abs(i - j) === width - 1 ? Math.SQRT2 : 1)
      const slope = (heights[i] - heights[j]) / length
      const power = Math.sqrt(area[i]) * slope
      cut[i] = 1.6 * power / (power + 11)
    }
    // Spread part of the incision to both banks to avoid one-cell trenches.
    for (let i = width; i < count - width; i++) {
      bank[i] = (cut[i - 1] + 2 * cut[i] + cut[i + 1]) * 0.25
    }
    for (let i = width; i < count - width; i++) {
      if (receiver[i] < 0 || fixed[i]) continue
      const spread = (bank[i - width] + 2 * bank[i] + bank[i + width]) * 0.25
      heights[i] -= (0.19 * cut[i] + 0.81 * spread) * (1 - 0.88 * hardness[i])
    }
    route()
  }
  return {area, receiver}
}
