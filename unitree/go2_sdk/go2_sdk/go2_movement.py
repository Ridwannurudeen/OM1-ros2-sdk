import json

import rclpy
from geometry_msgs.msg import Twist
from rclpy.node import Node
from unitree_api.msg import Request, RequestHeader, RequestIdentity


class CmdVelToSportNode(Node):
    """
    Convert cmd_vel messages into Unitree Go2 sport API movement commands.

    Includes safety features for real-robot operation:
    - configurable velocity clamping
    - command deadband filtering
    - watchdog timeout that sends STOPMOVE when commands stop
    """

    SPORT_API_ID_MOVE = 1008
    SPORT_API_ID_BALANCESTAND = 1002
    SPORT_API_ID_STOPMOVE = 1003

    def __init__(self):
        super().__init__("cmd_vel_to_sport_node")

        # Real-robot-safe defaults. These can be overridden from launch.
        self.declare_parameter("max_linear_velocity", 0.6)
        self.declare_parameter("max_lateral_velocity", 0.4)
        self.declare_parameter("max_angular_velocity", 1.0)
        self.declare_parameter("movement_timeout", 0.4)
        self.declare_parameter("deadband_linear", 0.02)
        self.declare_parameter("deadband_angular", 0.03)
        self.declare_parameter("watchdog_hz", 20.0)
        self.declare_parameter("send_balance_stand_on_startup", True)

        self.max_linear_velocity = float(
            self.get_parameter("max_linear_velocity").value
        )
        self.max_lateral_velocity = float(
            self.get_parameter("max_lateral_velocity").value
        )
        self.max_angular_velocity = float(
            self.get_parameter("max_angular_velocity").value
        )
        self.movement_timeout = float(self.get_parameter("movement_timeout").value)
        self.deadband_linear = float(self.get_parameter("deadband_linear").value)
        self.deadband_angular = float(self.get_parameter("deadband_angular").value)
        self.watchdog_hz = float(self.get_parameter("watchdog_hz").value)
        self.send_balance_stand_on_startup = bool(
            self.get_parameter("send_balance_stand_on_startup").value
        )

        self.cmd_vel_subscriber = self.create_subscription(
            Twist, "cmd_vel", self.cmd_vel_callback, 10
        )

        self.sport_publisher = self.create_publisher(Request, "/api/sport/request", 10)

        self.last_cmd_time = self.get_clock().now()
        self.motion_active = False

        timer_period = 1.0 / max(self.watchdog_hz, 1.0)
        self.watchdog_timer = self.create_timer(timer_period, self.watchdog_callback)

        self.get_logger().info("CmdVel to Sport Node initialized")
        self.get_logger().info(
            "Safety config: "
            f"max_vx={self.max_linear_velocity:.2f}, "
            f"max_vy={self.max_lateral_velocity:.2f}, "
            f"max_wz={self.max_angular_velocity:.2f}, "
            f"timeout={self.movement_timeout:.2f}s"
        )

    def _clamp(self, value: float, limit: float) -> float:
        return max(-limit, min(limit, value))

    def _apply_deadband(self, value: float, deadband: float) -> float:
        if abs(value) < deadband:
            return 0.0
        return value

    def cmd_vel_callback(self, msg: Twist):
        """Convert Twist command into Unitree move request."""
        self.last_cmd_time = self.get_clock().now()

        linear_x = self._clamp(msg.linear.x, self.max_linear_velocity)
        linear_y = self._clamp(msg.linear.y, self.max_lateral_velocity)
        angular_z = self._clamp(msg.angular.z, self.max_angular_velocity)

        linear_x = self._apply_deadband(linear_x, self.deadband_linear)
        linear_y = self._apply_deadband(linear_y, self.deadband_linear)
        angular_z = self._apply_deadband(angular_z, self.deadband_angular)

        if linear_x == 0.0 and linear_y == 0.0 and angular_z == 0.0:
            if self.motion_active:
                self.send_stop_command()
                self.motion_active = False
            return

        request_msg = Request()
        request_msg.header = RequestHeader()
        request_msg.header.identity = RequestIdentity()
        request_msg.header.identity.api_id = self.SPORT_API_ID_MOVE
        request_msg.parameter = json.dumps(
            {
                "x": float(linear_x),
                "y": float(linear_y),
                "z": float(angular_z),
            }
        )

        self.sport_publisher.publish(request_msg)
        self.motion_active = True

    def watchdog_callback(self):
        """Stop robot if no recent velocity command has been received."""
        if not self.motion_active:
            return

        elapsed = (self.get_clock().now() - self.last_cmd_time).nanoseconds / 1e9
        if elapsed > self.movement_timeout:
            self.send_stop_command()
            self.motion_active = False
            self.get_logger().warn(
                f"No cmd_vel for {elapsed:.2f}s (> {self.movement_timeout:.2f}s). STOPMOVE sent."
            )

    def send_stop_command(self):
        """Send a STOPMOVE command to the robot."""
        request_msg = Request()
        request_msg.header = RequestHeader()
        request_msg.header.identity = RequestIdentity()
        request_msg.header.identity.api_id = self.SPORT_API_ID_STOPMOVE
        request_msg.parameter = ""
        self.sport_publisher.publish(request_msg)

    def send_balance_stand_command(self):
        """Send a BALANCESTAND command before movement starts."""
        request_msg = Request()
        request_msg.header = RequestHeader()
        request_msg.header.identity = RequestIdentity()
        request_msg.header.identity.api_id = self.SPORT_API_ID_BALANCESTAND
        request_msg.parameter = ""
        self.sport_publisher.publish(request_msg)
        self.get_logger().info("BALANCESTAND command sent")

    def destroy_node(self):
        # Ensure robot gets a stop on node shutdown.
        try:
            self.send_stop_command()
        except Exception:
            pass
        return super().destroy_node()


def main(args=None):
    """Run CmdVelToSportNode."""
    rclpy.init(args=args)

    node = None
    try:
        node = CmdVelToSportNode()
        if node.send_balance_stand_on_startup:
            node.send_balance_stand_command()
        rclpy.spin(node)
    except Exception as exc:
        print(f"CmdVelToSportNode encountered an error: {exc}")
    finally:
        if node is not None:
            node.destroy_node()
        rclpy.shutdown()


if __name__ == "__main__":
    main()
