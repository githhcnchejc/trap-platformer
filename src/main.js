import './style.css'
import Phaser from 'phaser'

let deaths = 0
let trapTriggered = false

class TrapLevel extends Phaser.Scene {
  constructor() {
    super('TrapLevel')
  }

  create() {
    trapTriggered = false
    this.physics.world.setBounds(0, 0, 1200, 650)
    this.cameras.main.setBounds(0, 0, 1200, 650)

    // Original neon-night level art, drawn with Phaser primitives.
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x17132f, 0x17132f, 0x080b1a, 0x080b1a, 1)
    bg.fillRect(0, 0, 1200, 650)
    bg.lineStyle(1, 0x4a4775, 0.22)
    for (let x = 0; x < 1200; x += 40) bg.lineBetween(x, 0, x, 650)
    for (let y = 0; y < 650; y += 40) bg.lineBetween(0, y, 1200, y)

    this.add.text(40, 32, 'TRAP//TEST   —   LEVEL 01', {
      fontFamily: 'monospace', fontSize: '18px', color: '#b6a8ff'
    }).setScrollFactor(0).setDepth(20)
    this.hud = this.add.text(40, 62, '', {
      fontFamily: 'monospace', fontSize: '16px', color: '#ffffff'
    }).setScrollFactor(0).setDepth(20)

    this.platforms = this.physics.add.staticGroup()
    const platform = (x, y, w, h = 24, color = 0x7770b5) => {
      const block = this.add.rectangle(x, y, w, h, color)
      block.setStrokeStyle(2, 0xb8aaff, 0.8)
      this.physics.add.existing(block, true)
      this.platforms.add(block)
      return block
    }

    platform(150, 580, 300, 40)
    platform(390, 500, 140)
    platform(600, 420, 140)
    platform(780, 500, 150)
    platform(1020, 580, 360, 40)
    platform(920, 430, 90, 18, 0x39345d)

    const playerArt = this.makeTexture('runner', 30, 38, 0x71f6d1)
    this.player = this.physics.add.sprite(75, 520, playerArt)
    this.player.setCollideWorldBounds(true)
    this.player.setBounce(0.03)
    this.player.setMaxVelocity(340, 700)
    this.player.body.setSize(24, 34)
    this.physics.add.collider(this.player, this.platforms)

    this.cameras.main.startFollow(this.player, true, 0.08, 0.08)
    this.cursors = this.input.keyboard.createCursorKeys()
    this.keys = this.input.keyboard.addKeys('A,D,W,SPACE,R')

    // A tempting exit. The floor beneath it is the surprise.
    this.exit = this.add.rectangle(1090, 535, 44, 54, 0x4bff91, 0.9)
    this.exit.setStrokeStyle(3, 0xbaffd1)
    this.add.text(1045, 480, 'EXIT', {
      fontFamily: 'monospace', fontSize: '20px', color: '#8dffb9'
    })
    this.exitZone = this.add.zone(1085, 530, 70, 90)
    this.physics.add.existing(this.exitZone, true)

    // The trap is invisible until the player commits to the exit.
    this.trap = this.add.container(850, 550)
    for (let i = 0; i < 8; i++) {
      const spike = this.add.triangle(i * 30, 0, 0, 28, 15, 0, 30, 28, 0xff4568)
      spike.setVisible(false)
      this.trap.add(spike)
    }
    this.trapZone = this.add.zone(850, 555, 240, 40)
    this.physics.add.existing(this.trapZone, true)
    this.physics.add.overlap(this.player, this.exitZone, () => {
      if (!trapTriggered) this.triggerTrap()
      else this.winLevel()
    })
    this.physics.add.overlap(this.player, this.trapZone, () => {
      if (trapTriggered) this.die('You trusted the exit.')
    })

    this.add.text(40, 610, 'MOVE  A/D or ←/→     JUMP  W / SPACE / ↑     R  RESTART', {
      fontFamily: 'monospace', fontSize: '14px', color: '#8d8ba9'
    }).setScrollFactor(0).setDepth(20)

    this.physics.world.on('worldbounds', () => this.die('Out of bounds'))
    this.player.body.onWorldBounds = true
    this.updateHud()
  }

  makeTexture(key, w, h, color) {
    const g = this.make.graphics({ x: 0, y: 0, add: false })
    g.fillStyle(color, 1)
    g.fillRoundedRect(0, 0, w, h, 7)
    g.lineStyle(2, 0xeaffff, 1)
    g.strokeRoundedRect(0, 0, w, h, 7)
    g.generateTexture(key, w, h)
    g.destroy()
    return key
  }

  update() {
    if (!this.player?.active) return
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) {
      this.scene.restart()
      return
    }
    const left = this.cursors.left.isDown || this.keys.A.isDown
    const right = this.cursors.right.isDown || this.keys.D.isDown
    const jump = Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.cursors.space) ||
      Phaser.Input.Keyboard.JustDown(this.keys.W)

    if (left) this.player.setAccelerationX(-1100)
    else if (right) this.player.setAccelerationX(1100)
    else this.player.setAccelerationX(0)

    if (!left && !right) this.player.setVelocityX(this.player.body.velocity.x * 0.86)
    if (jump && this.player.body.blocked.down) this.player.setVelocityY(-490)
    if (this.player.y > 640) this.die('Fell off the map')
  }

  triggerTrap() {
    trapTriggered = true
    this.trap.list.forEach(spike => spike.setVisible(true))
    this.exit.setFillStyle(0xff4568)
    this.add.text(770, 410, 'NOPE.', {
      fontFamily: 'monospace', fontSize: '32px', color: '#ff4568'
    }).setDepth(10)
    this.player.setVelocity(-260, -180)
    this.cameras.main.shake(220, 0.012)
    this.updateHud()
  }

  die(reason) {
    if (this.dead || !this.player?.active) return
    this.dead = true
    deaths++
    this.updateHud()
    this.cameras.main.flash(120, 255, 50, 90)
    this.add.text(this.player.x, this.player.y - 45, reason, {
      fontFamily: 'monospace', fontSize: '18px', color: '#ff6580',
      backgroundColor: '#181326', padding: { x: 8, y: 5 }
    }).setDepth(30)
    this.time.delayedCall(350, () => this.scene.restart())
  }

  winLevel() {
    if (this.won) return
    this.won = true
    this.player.setVelocity(0, 0)
    this.physics.world.pause()
    this.add.rectangle(600, 325, 500, 190, 0x15132d, 0.96).setScrollFactor(0).setDepth(40).setStrokeStyle(3, 0x8dffb9)
    this.add.text(600, 285, 'LEVEL CLEARED? ', {
      fontFamily: 'monospace', fontSize: '36px', color: '#8dffb9'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(41)
    this.add.text(600, 350, 'Press R to try again. The next one lies more.', {
      fontFamily: 'monospace', fontSize: '16px', color: '#ffffff'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(41)
  }

  updateHud() {
    this.hud.setText('DEATHS: ' + deaths + '     ' + (trapTriggered ? 'EXIT STATUS: FAKE' : 'EXIT STATUS: UNKNOWN'))
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: 1000,
  height: 650,
  backgroundColor: '#101023',
  pixelArt: true,
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 1000 }, debug: false }
  },
  scene: [TrapLevel],
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }
})
