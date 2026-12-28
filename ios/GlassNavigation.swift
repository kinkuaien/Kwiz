import UIKit

/// A single system glass surface shared by the phone dock and tablet sidebar.
/// Web content remains the source of truth for route, selection and unsaved edits.
@available(iOS 26.0, *)
final class GlassNavigation: UIView {
    private let glass = UIVisualEffectView()
    private let indicator = UIView()
    private var controls: [UIButton] = []
    private let labels = ["首页","题库","复习","知识库","统计","设置"]
    private let symbols = ["house","books.vertical","arrow.clockwise","book.closed","chart.bar","slider.horizontal.3"]
    private var rail = false
    private var warm = false
    private var selected = -1
    private var dragging: Int?
    private let feedback = UISelectionFeedbackGenerator()
    var activate: ((Int)->Void)?

    override init(frame:CGRect) {
        super.init(frame:frame)
        isHidden = true
        accessibilityIdentifier = "kwiz.navigation"
        accessibilityTraits = .tabBar
        glass.clipsToBounds = true
        glass.layer.cornerCurve = .continuous
        addSubview(glass)
        indicator.isUserInteractionEnabled = false
        indicator.layer.cornerCurve = .continuous
        glass.contentView.addSubview(indicator)
        let drag = UIPanGestureRecognizer(target:self,action:#selector(pan(_:)))
        drag.maximumNumberOfTouches = 1
        glass.addGestureRecognizer(drag)
        NotificationCenter.default.addObserver(self, selector:#selector(material),
            name:UIAccessibility.reduceTransparencyStatusDidChangeNotification, object:nil)
        registerForTraitChanges([UITraitUserInterfaceStyle.self,UITraitAccessibilityContrast.self,
                                 UITraitPreferredContentSizeCategory.self]) { (view:GlassNavigation, _:UITraitCollection) in
            view.material()
        }
        material()
    }
    required init?(coder:NSCoder) { fatalError("init(coder:)") }

    @objc private func material() {
        if UIAccessibility.isReduceTransparencyEnabled || traitCollection.accessibilityContrast == .high {
            glass.effect = nil
            glass.backgroundColor = .secondarySystemBackground
            glass.layer.borderWidth = 1
            glass.layer.borderColor = UIColor.separator.cgColor
        } else {
            let regular = UIGlassEffect(style:.regular)
            regular.isInteractive = true
            glass.effect = regular
            glass.backgroundColor = .clear
            glass.layer.borderWidth = 0
        }
        paint(selected)
    }
    private var accent:UIColor {
        if traitCollection.userInterfaceStyle == .dark {
            return warm ? UIColor(red:1,green:0.86,blue:0.59,alpha:1) : UIColor(red:0.65,green:0.81,blue:1,alpha:1)
        }
        return warm ? UIColor(red:0.46,green:0.26,blue:0.025,alpha:1) : UIColor(red:0.025,green:0.30,blue:0.75,alpha:1)
    }
    private func paint(_ index:Int) {
        indicator.isHidden = !controls.indices.contains(index)
        indicator.backgroundColor = accent.withAlphaComponent(traitCollection.userInterfaceStyle == .dark ? 0.20 : 0.13)
        for (i,button) in controls.enumerated() {
            let chosen = i == index
            var config = UIButton.Configuration.plain()
            config.contentInsets = .zero
            config.cornerStyle = .capsule
            config.title = labels[i]
            config.image = UIImage(systemName:symbols[i])
            config.imagePlacement = .top
            config.imagePadding = 3
            config.baseForegroundColor = chosen ? accent : .label
            config.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize:rail ? 20 : 18,weight:chosen ? .semibold : .regular)
            let base = UIFont.systemFont(ofSize:rail ? 12 : 11, weight:chosen ? .semibold : .medium)
            let font = UIFontMetrics(forTextStyle:.caption2).scaledFont(for:base,maximumPointSize:14)
            config.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { incoming in
                var outgoing = incoming
                outgoing.font = font
                return outgoing
            }
            button.configuration = config
            button.titleLabel?.numberOfLines = 1
            button.titleLabel?.adjustsFontSizeToFitWidth = true
            button.titleLabel?.minimumScaleFactor = 0.82
            button.accessibilityTraits = i == selected ? [.button,.selected] : [.button]
            button.accessibilityLabel = labels[i]
            button.showsLargeContentViewer = true
            button.largeContentTitle = labels[i]
            button.largeContentImage = config.image
        }
    }
    func apply(_ info:[String:Any]) {
        guard info["visible"] as? Bool == true, let count=info["count"] as? Int,
              count == 5 || count == 6, let next=info["selected"] as? Int, next >= -1 && next < count else {
            isHidden = true
            dragging = nil
            return
        }
        let side = info["rail"] as? Bool == true
        let animate = !isHidden && rail == side && controls.count == count && selected != next
        rail = side
        warm = info["warm"] as? Bool == true
        if controls.count != count {
            controls.forEach { $0.removeFromSuperview() }
            controls = (0..<count).map { i in
                let button = UIButton(type:.system)
                button.accessibilityIdentifier = "kwiz.tab.\(i)"
                button.addAction(UIAction { [weak self] _ in self?.activate?(i) }, for:.touchUpInside)
                glass.contentView.addSubview(button)
                return button
            }
        }
        selected = next
        dragging = nil
        isHidden = false
        position()
        setNeedsLayout()
        paint(next)
        moveIndicator(to:CGFloat(next),animated:animate)
    }
    func position() {
        guard let canvas=superview,!controls.isEmpty,!isHidden else {return}
        let safe = canvas.window?.safeAreaInsets ?? canvas.safeAreaInsets
        let available = canvas.bounds.inset(by:safe)
        let w = min(510,available.width-max(20,min(38,available.width*0.066)))
        let h:CGFloat = canvas.bounds.height <= 500 ? 56 : 66
        let target:CGRect
        if rail {
            let tall = CGFloat(controls.count)*64+12
            target = CGRect(x:available.minX+12,y:available.midY-tall/2,width:76,height:tall)
        } else {
            target = CGRect(x:available.midX-w/2,y:canvas.bounds.maxY-max(safe.bottom,12)-h,width:w,height:h)
        }
        if frame != target { frame=target }
    }
    private func slot(_ index:CGFloat)->CGRect {
        let count = CGFloat(max(1,controls.count))
        let w = (bounds.width-12)/(rail ? 1 : count)
        let h = (bounds.height-12)/(rail ? count : 1)
        return CGRect(x:6+(rail ? 0 : index*w),y:6+(rail ? index*h : 0),width:w,height:h)
    }
    override func layoutSubviews() {
        super.layoutSubviews()
        glass.frame = bounds
        glass.layer.cornerRadius = min(bounds.width,bounds.height)/2
        for (i,button) in controls.enumerated() { button.frame = slot(CGFloat(i)) }
        if dragging == nil { moveIndicator(to:CGFloat(selected),animated:false) }
    }
    private func moveIndicator(to index:CGFloat,animated:Bool){
        let box=slot(max(0,index))
        let update={ self.indicator.frame=box; self.indicator.layer.cornerRadius=min(box.width,box.height)/2 }
        if animated && !UIAccessibility.isReduceMotionEnabled {
            UIView.animate(withDuration:0.32,delay:0,usingSpringWithDamping:0.83,initialSpringVelocity:0.35,
                           options:[.beginFromCurrentState,.allowUserInteraction],animations:update)
        } else { update() }
    }
    @objc private func pan(_ recognizer:UIPanGestureRecognizer) {
        guard !controls.isEmpty else {return}
        let point=recognizer.location(in:self)
        let unit=slot(0)
        let offset=rail ? (point.y-unit.midY)/unit.height : (point.x-unit.midX)/unit.width
        let position=min(CGFloat(controls.count-1),max(0,offset))
        let index=Int(position.rounded())
        switch recognizer.state {
        case .began,.changed:
            if dragging != index {
                if dragging != nil { feedback.selectionChanged() }
                dragging=index
                paint(index)
            }
            moveIndicator(to:position,animated:false)
        default:
            dragging=nil
            if recognizer.state == .ended && bounds.insetBy(dx:-20,dy:-20).contains(point) {
                activate?(index)
            }
            paint(selected)
            moveIndicator(to:CGFloat(selected),animated:true)
        }
    }
}
