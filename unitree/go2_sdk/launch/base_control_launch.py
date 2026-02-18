from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node
from launch_ros.parameter_descriptions import ParameterValue


def generate_launch_description():
    """Launch Go2 base control with safer defaults for physical robot teleop."""

    joy_dev = LaunchConfiguration("joy_dev")
    joy_deadzone = ParameterValue(LaunchConfiguration("joy_deadzone"), value_type=float)
    joy_autorepeat_rate = ParameterValue(
        LaunchConfiguration("joy_autorepeat_rate"), value_type=float
    )

    enable_button = ParameterValue(LaunchConfiguration("enable_button"), value_type=int)
    turbo_button = ParameterValue(LaunchConfiguration("turbo_button"), value_type=int)
    scale_linear = ParameterValue(LaunchConfiguration("scale_linear"), value_type=float)
    scale_angular = ParameterValue(
        LaunchConfiguration("scale_angular"), value_type=float
    )
    scale_turbo_linear = ParameterValue(
        LaunchConfiguration("scale_turbo_linear"), value_type=float
    )
    scale_turbo_angular = ParameterValue(
        LaunchConfiguration("scale_turbo_angular"), value_type=float
    )

    max_linear_velocity = ParameterValue(
        LaunchConfiguration("max_linear_velocity"), value_type=float
    )
    max_lateral_velocity = ParameterValue(
        LaunchConfiguration("max_lateral_velocity"), value_type=float
    )
    max_angular_velocity = ParameterValue(
        LaunchConfiguration("max_angular_velocity"), value_type=float
    )
    movement_timeout = ParameterValue(
        LaunchConfiguration("movement_timeout"), value_type=float
    )

    return LaunchDescription(
        [
            DeclareLaunchArgument(
                "joy_dev", default_value="/dev/input/js0", description="Joystick device"
            ),
            DeclareLaunchArgument(
                "joy_deadzone", default_value="0.10", description="Joystick deadzone"
            ),
            DeclareLaunchArgument(
                "joy_autorepeat_rate",
                default_value="30.0",
                description="Joystick autorepeat rate (Hz)",
            ),
            DeclareLaunchArgument(
                "enable_button",
                default_value="5",
                description="Deadman/enable button index (Xbox RB)",
            ),
            DeclareLaunchArgument(
                "turbo_button",
                default_value="4",
                description="Turbo button index (Xbox LB)",
            ),
            DeclareLaunchArgument(
                "scale_linear",
                default_value="0.35",
                description="Default linear speed scale",
            ),
            DeclareLaunchArgument(
                "scale_angular",
                default_value="0.70",
                description="Default angular speed scale",
            ),
            DeclareLaunchArgument(
                "scale_turbo_linear",
                default_value="0.70",
                description="Turbo linear speed scale",
            ),
            DeclareLaunchArgument(
                "scale_turbo_angular",
                default_value="1.20",
                description="Turbo angular speed scale",
            ),
            DeclareLaunchArgument(
                "max_linear_velocity",
                default_value="0.60",
                description="Hard clamp for forward/back speed (m/s)",
            ),
            DeclareLaunchArgument(
                "max_lateral_velocity",
                default_value="0.40",
                description="Hard clamp for lateral speed (m/s)",
            ),
            DeclareLaunchArgument(
                "max_angular_velocity",
                default_value="1.00",
                description="Hard clamp for yaw speed (rad/s)",
            ),
            DeclareLaunchArgument(
                "movement_timeout",
                default_value="0.40",
                description="Watchdog timeout in seconds before STOPMOVE",
            ),
            Node(
                package="go2_sdk",
                executable="cmd_vel_to_go2",
                name="cmd_vel_to_go2",
                output="screen",
                parameters=[
                    {
                        "max_linear_velocity": max_linear_velocity,
                        "max_lateral_velocity": max_lateral_velocity,
                        "max_angular_velocity": max_angular_velocity,
                        "movement_timeout": movement_timeout,
                    }
                ],
            ),
            Node(
                package="go2_sdk",
                executable="go2_sport_action",
                name="go2_sport_action",
                output="screen",
                parameters=[
                    {
                        "mode_enable_button": enable_button,
                    }
                ],
            ),
            Node(
                package="joy",
                executable="joy_node",
                name="joy_node",
                output="screen",
                parameters=[
                    {
                        "dev": joy_dev,
                        "deadzone": joy_deadzone,
                        "autorepeat_rate": joy_autorepeat_rate,
                    }
                ],
            ),
            Node(
                package="teleop_twist_joy",
                executable="teleop_node",
                name="teleop_twist_joy_node",
                output="screen",
                parameters=[
                    {
                        "axis_linear.x": 1,
                        "axis_linear.y": 0,
                        "axis_angular.z": 3,
                        "require_enable_button": True,
                        "enable_button": enable_button,
                        "scale_linear.x": scale_linear,
                        "scale_angular.z": scale_angular,
                        "enable_turbo_button": turbo_button,
                        "scale_turbo_linear.x": scale_turbo_linear,
                        "scale_turbo_angular.z": scale_turbo_angular,
                    }
                ],
            ),
        ]
    )
